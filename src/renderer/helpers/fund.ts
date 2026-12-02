import NP from 'number-precision';
import dayjs from 'dayjs';
import { defaultWallet } from '@/store/features/wallet';
import * as Services from '@/services';
import * as Enums from '@/utils/enums';
import * as Utils from '@/utils';
import * as Adapter from '@/utils/adpters';

export function GetFundConfig(walletCode: string, walletsConfig: Wallet.SettingItem[]) {
  const walletConfig = walletsConfig.find(({ code }) => code === walletCode) || defaultWallet;
  const fundConfig = walletConfig.funds || [];
  const codeMap = Utils.GetCodeMap(fundConfig, 'code');
  return { fundConfig, codeMap };
}

/**
 * 统一成 MM-DD，兼容 '2026-10-20' / '10-20' / '2026-10-20 15:00' 两种写法
 */
export function ToMMDD(raw?: string) {
  const value = (raw || '').trim();
  if (!value) {
    return '';
  }
  const matched = value.match(/(?:\d{4}-)?(\d{1,2})-(\d{1,2})/);
  return matched ? `${matched[1].padStart(2, '0')}-${matched[2].padStart(2, '0')}` : '';
}

/**
 * 是否有可展示的净值数据（今日估值 / 已公布净值）。
 * 原版不做「未开市就隐藏」的处理：没有今日估值时展示最近一个已公布净值日的数据。
 */
export function HasTodayData(fund: Fund.ResponseItem & Fund.FixData) {
  const fixDate = ToMMDD(fund.fixDate) || ToMMDD(fund.jzrq);
  if (fixDate) {
    return true;
  }
  return !!isValidEstimate(fund);
}

/**
 * 数据源是否给出了有效的盘中估值（只校验字段是否完整，是否是今天的由 CalcFund 判断）
 */
export function isValidEstimate(fund: Fund.ResponseItem) {
  const raw = (fund.gztime || '').trim();
  // 数据源用 "2026-暂无估值" 这类占位值
  if (!raw || !/\d{2}:\d{2}/.test(raw)) {
    return false;
  }
  if (!Utils.NotEmpty(fund.gszzl) || fund.gszzl === '' || !Number.isFinite(Number(fund.gszzl))) {
    return false;
  }
  return !!fund.gsz && fund.gsz !== '' && Number.isFinite(Number(fund.gsz));
}

/**
 * 估值时间是否是今天。
 * 未开市/非交易日时数据源返回的仍是上一交易日收盘的估值，不能算作当日盈亏。
 */
export function isEstimateToday(fund: Fund.ResponseItem) {
  const raw = (fund.gztime || '').trim();
  if (!raw) {
    return false;
  }
  // 数据源用 "2026-暂无估值" 这类占位值
  if (!/\d{2}:\d{2}/.test(raw)) {
    return false;
  }
  const matched = raw.match(/(\d{4}-)?(\d{1,2})-(\d{1,2})/);
  if (!matched) {
    return false;
  }
  const date = `${matched[2].padStart(2, '0')}-${matched[3].padStart(2, '0')}`;
  if (date !== dayjs().format('MM-DD')) {
    return false;
  }
  // 时间点不能晚于当前时间（容忍 5 分钟误差）
  const time = raw.match(/(\d{1,2}):(\d{2})\s*$/);
  if (time) {
    const now = dayjs();
    const minutes = Number(time[1]) * 60 + Number(time[2]);
    if (minutes > now.hour() * 60 + now.minute() + 5) {
      return false;
    }
  }
  return true;
}

export function GetFundConfigMaps(codes: string[], walletsConfig: Wallet.SettingItem[]) {
  return codes.map((code) => GetFundConfig(code, walletsConfig).codeMap);
}

export async function GetFixFunds(funds: (Fund.ResponseItem & Fund.FixData)[]) {
  const collectors = funds
    // 批量接口已经给出最新净值 + 当日涨跌幅的基金不用再爬页面；
    // 只有还没拿到最新净值（如货币基金/批量接口缺字段）的才补抓
    .filter(({ fixDate, jzrq }) => ToMMDD(fixDate) !== ToMMDD(jzrq))
    .map(
      ({ fundcode }) =>
        () =>
          Services.Fund.GetFixFromEastMoney(fundcode!)
    );
  const list = await Adapter.ChokeGroupAdapter(collectors, 3, 500);
  return list.filter(Utils.NotEmpty);
}

/**
 * 天天基金批量接口同时返回净值日期(PDATE) 与当日涨跌幅(NAVCHGRT)：
 * 直接生成该净值日的 fix 数据，避免再逐只抓取基金页面。
 * 未开市时 CalcFund 会拿这份数据按原版展示「最近一个净值日」的收益。
 */
function applyLatestFix(fund: Fund.ResponseItem & Fund.FixData & { navchgrt?: string }) {
  const jzrq = ToMMDD(fund.jzrq);
  if (!jzrq) {
    return;
  }
  const navchgrt = fund.navchgrt;
  if (navchgrt === undefined || navchgrt === '' || !Number.isFinite(Number(navchgrt))) {
    return;
  }
  if (!fund.dwjz || !Number.isFinite(Number(fund.dwjz))) {
    return;
  }
  fund.fixDate = jzrq;
  fund.fixDwjz = fund.dwjz;
  fund.fixZzl = String(navchgrt);
}

export async function GetFunds(config: Fund.SettingItem[], fundApiTypeSetting: Enums.FundApiType) {
  const codes = config.map(({ code }) => code).filter(Boolean);

  // 天天基金批量估值接口：一次请求拿全部基金的净值信息（主动型基金已不再返回盘中估值）
  // 新浪批量估值接口：一次请求拿全部基金的盘中估值，两个接口并行
  if ((fundApiTypeSetting === Enums.FundApiType.Eastmoney || fundApiTypeSetting === Enums.FundApiType.Sina) && codes.length) {
    const [valuations, batchSinaEstimates] = await Promise.all([
      Services.Fund.GetValuationsFromEastmoney(codes),
      Services.Fund.GetEstimatesFromSina(codes),
    ]);

    // 新浪批量接口不可用时退回逐只请求（两个接口域名不同，可能只有一个能访问）
    let sinaEstimates = batchSinaEstimates;
    if (!sinaEstimates.length && codes.length) {
      const estimates = await Adapter.ChokeGroupAdapter(
        codes.map(
          (code) =>
            async (): Promise<Fund.ResponseItem | undefined> => {
              const estimate = await Services.Fund.GetEstimateFromSina(code, 2);
              if (!estimate) {
                return undefined;
              }
              return {
                fundcode: code,
                gsz: estimate.gsz,
                gszzl: estimate.gszzl,
                gztime: estimate.gztime,
                estimateSource: 'sina',
              };
            }
        ),
        3,
        100
      );
      sinaEstimates = estimates.filter(Utils.NotEmpty);
    }

    const valuationMap = Utils.GetCodeMap(valuations, 'fundcode');
    const sinaMap = Utils.GetCodeMap(sinaEstimates, 'fundcode');
    const resolvedMap: Record<string, Fund.ResponseItem & Fund.FixData> = {};
    const missing: string[] = [];

    codes.forEach((code) => {
      const valuation = valuationMap[code];
      const sina = sinaMap[code];
      if (!valuation && !sina) {
        missing.push(code);
        return;
      }

      const fund: Fund.ResponseItem & Fund.FixData & { navchgrt?: string } = {
        // 保留天天基金返回的 isCurrency / navchgrt 等字段
        ...(valuation || {}),
        fundcode: code,
        name: valuation?.name || sina?.name || '',
        dwjz: valuation?.dwjz || sina?.dwjz || '',
        jzrq: valuation?.jzrq || '',
        gsz: valuation?.gsz || '',
        gszzl: valuation?.gszzl || '',
        gztime: valuation?.gztime || '',
      };

      // 估值来源：天天基金优先，其次新浪；是否属于今天由 CalcFund 判断
      const estimate = valuation && isValidEstimate(valuation) ? valuation : sina && isValidEstimate(sina) ? sina : undefined;
      if (estimate) {
        fund.gsz = estimate.gsz!;
        fund.gszzl = estimate.gszzl;
        fund.gztime = estimate.gztime || '';
        fund.estimateSource = estimate === valuation ? 'eastmoney' : 'sina';
      } else {
        fund.gszzl = '';
        fund.gztime = '';
        fund.estimateSource = undefined;
      }

      // 没有估值时估算值退回最新净值，避免 UI 显示上一交易日的旧估值
      fund.gsz = fund.gsz || fund.dwjz || '';

      // 最近公布净值日的数据（净值 + 当日涨跌幅），未开市时按原版展示它
      applyLatestFix(fund);
      resolvedMap[code] = fund;
    });

    // 两个批量接口都没有返回的基金再逐只兜底
    if (missing.length) {
      const fallback = await Adapter.ChokeGroupAdapter(
        missing.map((code) => () => GetFund(code, fundApiTypeSetting)),
        3,
        300
      );
      fallback.filter(Utils.NotEmpty).forEach((fund) => {
        resolvedMap[fund.fundcode!] = fund;
      });
    }

    // 按配置顺序返回
    return codes.map((code) => resolvedMap[code]).filter(Utils.NotEmpty);
  }

  const collectors = config.map(
    ({ code }) =>
      () =>
        GetFund(code, fundApiTypeSetting)
  );
  const load = () => {
    switch (fundApiTypeSetting) {
      case Enums.FundApiType.Tencent:
        return Adapter.ChokeGroupAdapter(collectors, 3, 300);
      case Enums.FundApiType.Ant:
        return Adapter.ChokeGroupAdapter(collectors, 4, 400);
      case Enums.FundApiType.Fund10jqka:
        return Adapter.ChokeGroupAdapter(collectors, 5, 500);
      case Enums.FundApiType.Eastmoney:
      default:
        return Adapter.ChokeGroupAdapter(collectors, 5, 500);
    }
  };
  const list = await load();

  return list.filter(Utils.NotEmpty);
}

export async function GetFund(code: string, fundApiTypeSetting: Enums.FundApiType) {
  switch (fundApiTypeSetting) {
    case Enums.FundApiType.Tencent:
      return Services.Fund.FromTencent(code);
    case Enums.FundApiType.Ant:
      return Services.Fund.FromFund123(code);
    case Enums.FundApiType.Fund10jqka:
      return Services.Fund.FromFund10jqka(code);
    case Enums.FundApiType.Sina:
      return GetFundFromSina(code);
    case Enums.FundApiType.Eastmoney:
    default:
      // 默认请求天天基金
      return Services.Fund.FromEastmoney(code);
  }
}

/**
 * 新浪估值 + 天天基金基础信息（名称/净值）组合成完整基金数据
 */
async function GetFundFromSina(code: string) {
  const [estimate, fix] = await Promise.all([
    Services.Fund.GetEstimateFromSina(code, 2),
    Services.Fund.GetFixFromEastMoney(code),
  ]);
  if (!estimate && !fix) {
    return;
  }
  const dwjz = fix?.fixDwjz || '';
  return {
    fundcode: code,
    name: fix?.fixName || '',
    dwjz,
    jzrq: fix?.fixDate || '',
    gsz: estimate?.gsz || dwjz,
    gszzl: estimate?.gszzl || '',
    gztime: estimate?.gztime || '',
    estimateSource: estimate ? ('sina' as const) : undefined,
  } as Fund.ResponseItem;
}

export function CalcFund(fund: Fund.ResponseItem & Fund.FixData, codeMap: Fund.CodeMap) {
  const config = codeMap[fund.fundcode!];
  const cyfe = config?.cyfe || 0;
  const cbj = config?.cbj;
  const memo = config?.memo;

  // 统一成 MM-DD 再比较，避免 2026-10-20 / 10-20 两种写法
  const today = dayjs().format('MM-DD');
  // 最近公布净值日期（天天基金批量接口的 PDATE / 页面 .fix_date）
  const navDate = ToMMDD(fund.jzrq);
  const fixDate = ToMMDD(fund.fixDate) || navDate;
  const estimateDate = ToMMDD(fund.gztime);

  // 今日净值已公布
  const isFixToday = !!fixDate && fixDate === today && !!fund.fixDwjz;
  // 今日盘中估值（数据源给的是今天的估值）
  const hasEstimate =
    !isFixToday &&
    estimateDate === today &&
    Utils.NotEmpty(fund.gsz) &&
    fund.gsz !== '' &&
    Number.isFinite(Number(fund.gsz));
  // 未开市/非交易日：没有今日数据时，按原版展示最近一个已公布净值日的实际数据
  const isLatestDay = !isFixToday && !hasEstimate && !!fixDate && !!fund.fixDwjz;
  // isFix：展示的是「已公布净值」而不是盘中估值
  const isFix = isFixToday || isLatestDay;
  const hasTodayData = isFix || hasEstimate;

  // 最新净值（用于持有金额、持有收益）
  const dwjz = isFix ? fund.fixDwjz! : fund.dwjz || fund.gsz || '';
  // 今日盈亏的比较基准：上一交易日净值
  const prevDwjz = (() => {
    if (!isFix) {
      return fund.dwjz!;
    }
    // 已公布净值日：用当日涨跌幅反推前一日净值
    const zzl = Number(fund.fixZzl);
    if (Number.isFinite(zzl) && zzl !== 0) {
      // 保留 4 位小数，避免长尾小数传到收益计算里
      return Number(NP.divide(fund.fixDwjz!, NP.plus(1, NP.divide(zzl, 100))).toFixed(4));
    }
    return fund.dwjz || fund.fixDwjz!;
  })();

  // 估算值（今日）：已公布净值 -> 今日净值；有盘中估值 -> 估值；否则 -> 最新净值
  const gsz = isFix ? fund.fixDwjz! : hasEstimate ? fund.gsz! : dwjz;
  const bjz = hasTodayData ? NP.minus(gsz!, prevDwjz) || 0 : 0;
  const jrsygz = hasTodayData ? NP.times(cyfe, bjz) : 0;
  const gszz = NP.times(gsz!, cyfe);
  const cyje = NP.times(dwjz!, cyfe);
  const cbje = cbj && NP.times(cbj, cyfe);
  // 持有收益率（百分比，例如 12.03）：原版用 NP.divide(a, b, 0.01) 换算成百分比，
  // 这里显式 *100 并保留 4 位小数，避免 number-precision 的长尾小数进到排序/展示里
  const cysyl = cbj && cbj > 0 ? Number((((Number(dwjz) - cbj) / cbj) * 100).toFixed(4)) : undefined;
  const cysy = cbj && NP.times(NP.minus(dwjz, cbj), cyfe);
  // 估算收益率：已公布净值日用当日涨跌幅，否则用盘中估值
  const gszzl = isFix ? fund.fixZzl : hasEstimate ? fund.gszzl : '';
  // 估算持有收益率：直接用估算净值算。原版是「持有收益率 + 估算涨幅」，
  // 收益率差较大时（如持有 +23% 遇上当日 -2%）会多算/少算 0.5 个百分点以上
  const gscysyl =
    cbj && cbj > 0 && hasTodayData ? (((Number(gsz) - cbj) / cbj) * 100).toFixed(2) : '';
  // cyfe: number; // 持有份额
  // bjz: number; // 比较值
  // jrsygz: number; // 今日收益估值
  // gszz: number; // 估算总值

  return {
    ...fund,
    cyfe, // 持有份额
    cbj, // 成本价
    memo, // 备注
    cbje, // 成本金额
    cyje, // 持有金额
    cysyl, // 持有收益率
    cysy, // 持有收益
    bjz, // 比较值
    jrsygz, // 今日收益估值
    gszz, // 估算
    isFix, // 是否展示已公布净值
    isFixToday, // 今日净值是否已公布
    isLatestDay, // 是否在展示最近一个已公布净值日的数据（未开市/非交易日）
    hasEstimate, // 今日是否有盘中估值
    hasTodayData, // 是否有可展示数据（今日估值或已公布净值）
    gsz, // 估算值（最新）
    dwjz, // 单位净值（最新）
    prevDwjz, // 上一交易日净值（今日盈亏基准）
    gszzl, // 估算收益率
    gscysyl, // 估算持有收益率
    jzrq: isFix ? fixDate : navDate, // 净值日期
  };
}

export function CalcFunds(funds: Fund.ResponseItem[] = [], codeMap: Fund.CodeMap) {
  const [zje, gszje, sygz, cysy, cbje, todayCount] = funds.reduce(
    ([a, b, c, d, e, f], fund) => {
      const calcFundResult = CalcFund(fund, codeMap);
      const { jrsygz, gszz, cyje, cysy, cbje, hasTodayData } = calcFundResult;
      return [a + cyje, b + gszz, c + (jrsygz || 0), d + (cysy || 0), e + (cbje || 0), f + (hasTodayData ? 1 : 0)];
    },
    [0, 0, 0, 0, 0, 0]
  );
  const gssyl = zje ? NP.times(NP.divide(sygz, zje), 100) : 0;
  const cysyl = cbje ? NP.times(NP.divide(cysy, cbje), 100) : 0;
  // hasTodayData: 今日是否有任何基金拿到了净值/估值，没有时不应展示「今日收益」
  return { zje, gszje, sygz, gssyl, cysy, cysyl, hasTodayData: todayCount > 0 };
}

export function CalcWalletsFund(fund: Fund.ResponseItem & Fund.FixData, codeMaps: Fund.CodeMap[]) {
  const { cyfe, jrsygz, cyje, cysy, cbje } = codeMaps.reduce(
    (r, codeMap) => {
      const calcFundResult = CalcFund(fund, codeMap);
      r.cyfe += calcFundResult.cyfe;
      r.jrsygz += calcFundResult.jrsygz;
      r.cyje += calcFundResult.cyje;
      r.cysy += calcFundResult.cysy || 0;
      r.cbje += calcFundResult.cbje || 0;
      return r;
    },
    { cyfe: 0, jrsygz: 0, cyje: 0, cysy: 0, cbje: 0 }
  );
  const cysyl = cbje ? NP.times(NP.divide(cysy, cbje), 100) : 0;
  return { cyfe, jrsygz, cyje, cysy, cbje, cysyl };
}

export function MergeFixFunds(funds: (Fund.ResponseItem & Fund.FixData)[], fixFunds: Fund.FixData[]) {
  const cloneFunds = Utils.DeepCopy(funds);
  const fixFundMap = Utils.GetCodeMap(fixFunds, 'code');

  cloneFunds.forEach((fund) => {
    const fixFund = fixFundMap[fund.fundcode!];
    if (fixFund) {
      fund.fixZzl = fixFund.fixZzl;
      fund.fixDate = fixFund.fixDate;
      fund.fixDwjz = fixFund.fixDwjz;
    }
  });
  return cloneFunds;
}

export function SortFund({
  codeMap,
  list,
  orderType,
  sortType,
}: {
  list: (Fund.ResponseItem & Fund.FixData & Fund.ExtraRow)[];
  sortType: Enums.FundSortType;
  codeMap: Fund.CodeMap;
  orderType: Enums.SortOrderType;
}) {
  const sortList = list.slice();
  sortList.sort((a, b) => {
    const calcA = CalcFund(a, codeMap);
    const calcB = CalcFund(b, codeMap);
    const t = orderType === Enums.SortOrderType.Asc ? 1 : -1;
    switch (sortType) {
      case Enums.FundSortType.Growth:
        return (Number(calcA.gszzl) - Number(calcB.gszzl)) * t;
      case Enums.FundSortType.Cost:
        return (Number(calcA.cbje || 0) - Number(calcB.cbje || 0)) * t;
      case Enums.FundSortType.Money:
        return (Number(calcA.jrsygz) - Number(calcB.jrsygz)) * t;
      case Enums.FundSortType.Estimate:
        return (Number(calcA.gszz) - Number(calcB.gszz)) * t;
      case Enums.FundSortType.Income:
        return (Number(calcA.cysy || 0) - Number(calcB.cysy || 0)) * t;
      case Enums.FundSortType.IncomeRate:
        return (Number(calcA.cysyl || 0) - Number(calcB.cysyl || 0)) * t;
      case Enums.FundSortType.Name:
        return calcA.name!.localeCompare(calcB.name!, 'zh') * t;
      case Enums.FundSortType.Custom:
      default:
        return (codeMap[b.fundcode!]?.originSort - codeMap[a.fundcode!]?.originSort) * t;
    }
  });
  return sortList;
}
