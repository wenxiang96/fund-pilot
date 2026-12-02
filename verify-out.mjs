var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../fund-pilot/src/renderer/helpers/fund.ts
import NP2 from "number-precision";
import dayjs2 from "dayjs";

// ../fund-pilot/src/renderer/services/fund.ts
var fund_exports = {};
__export(fund_exports, {
  FromEastmoney: () => FromEastmoney,
  FromFund10jqka: () => FromFund10jqka,
  FromFund123: () => FromFund123,
  FromTencent: () => FromTencent,
  GetAutomaticPlanFromEastmoney: () => GetAutomaticPlanFromEastmoney,
  GetEstimateFromSina: () => GetEstimateFromSina,
  GetEstimatedFromEastmoney: () => GetEstimatedFromEastmoney,
  GetEstimatesFromSina: () => GetEstimatesFromSina,
  GetEtfFundHourFromEastMoney: () => GetEtfFundHourFromEastMoney,
  GetFixFromEastMoney: () => GetFixFromEastMoney,
  GetFundDetailFromEastmoney: () => GetFundDetailFromEastmoney,
  GetFundFromMobileApi: () => GetFundFromMobileApi,
  GetFundInfoByNameFromEaseMoney: () => GetFundInfoByNameFromEaseMoney,
  GetFundManagerDetailFromEastMoney: () => GetFundManagerDetailFromEastMoney,
  GetFundPerformanceFromEastmoney: () => GetFundPerformanceFromEastmoney,
  GetFundRatingFromEasemoney: () => GetFundRatingFromEasemoney,
  GetIndustryRateFromEaseMoney: () => GetIndustryRateFromEaseMoney,
  GetInverstStyleFromEastmoney: () => GetInverstStyleFromEastmoney,
  GetQDIIFundFromEastMoney: () => GetQDIIFundFromEastMoney,
  GetQDIIFundFromFund10jqka: () => GetQDIIFundFromFund10jqka,
  GetQDIIFundFromFund123: () => GetQDIIFundFromFund123,
  GetRankDataFromEasemoney: () => GetRankDataFromEasemoney,
  GetRemoteFundsFromEastmoney: () => GetRemoteFundsFromEastmoney,
  GetSecuritiesWareHouseFromEastmoney: () => GetSecuritiesWareHouseFromEastmoney,
  GetStockWareHouseFromEastmoney: () => GetStockWareHouseFromEastmoney,
  GetTodayListFromEastmoney: () => GetTodayListFromEastmoney,
  GetValuationsFromEastmoney: () => GetValuationsFromEastmoney
});
import { fromUint8Array } from "js-base64";
import NP from "number-precision";
import * as cheerio from "cheerio";
import dayjs from "dayjs";

// stub-request.ts
var calls = [];
async function request(url, config2) {
  calls.push({ url, config: config2 });
  const target = new URL(url);
  if (config2?.searchParams) {
    for (const [k, v] of Object.entries(config2.searchParams)) {
      if (v !== void 0 && v !== null) target.searchParams.set(k, String(v));
    }
  }
  const res2 = await fetch(target, {
    method: config2?.method || "GET",
    headers: { "User-Agent": "Mozilla/5.0", ...config2?.headers || {} },
    body: config2?.body
  });
  const headers2 = Object.fromEntries(res2.headers.entries());
  const responseType = config2?.responseType || "text";
  if (responseType === "json") return { body: await res2.json(), headers: headers2 };
  if (responseType === "arraybuffer") return { body: await res2.arrayBuffer(), headers: headers2 };
  return { body: await res2.text(), headers: headers2 };
}

// stub-utils.ts
function NotEmpty(value) {
  return value !== null && value !== void 0;
}
function GetCodeMap(list, key) {
  return list.reduce((r, c, i) => {
    if (c instanceof Object) {
      const indexKey = c[key];
      if (indexKey !== void 0 && indexKey !== null) {
        r[indexKey] = { ...c, originSort: i };
      }
    }
    return r;
  }, {});
}
function DeepCopy(value) {
  return JSON.parse(JSON.stringify(value));
}
function Parsepingzhongdata(_body) {
  return {};
}
function ParseRemoteFunds(_body) {
  return [];
}

// ../fund-pilot/src/renderer/services/fund.ts
async function GetEstimateFromSina(code2, dataSource = 2) {
  try {
    const { body: body2 } = await request(
      "https://stock.finance.sina.com.cn/fundInfo/api/openapi.php/FdFundService.getEstimateNetworthPic",
      {
        searchParams: { symbol: code2 },
        headers: {
          "Referer": "https://finance.sina.com.cn/",
          "User-Agent": "Mozilla/5.0"
        },
        responseType: "text"
      }
    );
    const text = String(body2 || "");
    if (!text) return;
    let json;
    const start = text.indexOf("(");
    const end = text.lastIndexOf(")");
    if (start > 0 && end > start) {
      json = JSON.parse(text.slice(start + 1, end));
    } else {
      const braceStart = text.indexOf("{");
      json = JSON.parse(braceStart >= 0 ? text.slice(braceStart) : text);
    }
    const networth = json?.result?.data?.networth;
    if (!Array.isArray(networth) || !networth.length) return;
    const last2 = networth[networth.length - 1];
    const navKey = dataSource === 2 ? "pre_nav" : "pre_nav2";
    const rateKey = dataSource === 2 ? "growthrate" : "growthrate2";
    const nav = Number(last2[navKey]);
    const rate = Number(last2[rateKey]);
    if (!Number.isFinite(nav) || !Number.isFinite(rate)) return;
    return {
      gsz: nav.toFixed(4),
      // 新浪 growthrate 是小数（-0.00218），转成百分比
      gszzl: (rate * 100).toFixed(2),
      gztime: last2.pre_date && last2.min_time ? `${last2.pre_date} ${String(last2.min_time).slice(0, 5)}` : "",
      source: `sina${dataSource}`
    };
  } catch (error) {
    return;
  }
}
async function GetEstimatesFromSina(codes2) {
  const list = codes2.filter(Boolean);
  if (!list.length) {
    return [];
  }
  try {
    const { body: body2 } = await request(`https://hq.sinajs.cn/list=${list.map((code2) => `fu_${code2}`).join(",")}`, {
      headers: {
        "Referer": "https://finance.sina.com.cn/",
        "User-Agent": "Mozilla/5.0"
      },
      responseType: "arraybuffer"
    });
    if (!body2) {
      return [];
    }
    const text = new TextDecoder("gbk").decode(new Uint8Array(body2));
    return text.split("\n").reduce((result2, line) => {
      const matched = line.match(/hq_str_fu_(\d{6})="([^"]*)"/);
      if (!matched) {
        return result2;
      }
      const [, fundcode, content] = matched;
      const [name, time2, gsz2, dwjz2, , , gszzl2, date] = content.split(",");
      if (!gsz2 || !gszzl2 || !date) {
        return result2;
      }
      if (!Number.isFinite(Number(gsz2)) || !Number.isFinite(Number(gszzl2))) {
        return result2;
      }
      result2.push({
        fundcode,
        name,
        gsz: gsz2,
        dwjz: Number.isFinite(Number(dwjz2)) ? dwjz2 : "",
        gszzl: gszzl2,
        gztime: time2 ? `${date} ${time2.slice(0, 5)}` : date,
        estimateSource: "sina"
      });
      return result2;
    }, []);
  } catch (error) {
    return [];
  }
}
async function GetValuationsFromEastmoney(codes2) {
  const FIELDS = "FCODE,SHORTNAME,FUNDTYPE,NAVCHGRT,GSZZL,GZTIME,GSZ,NAV,PDATE";
  const hosts = ["https://fundcomapi.tiantianfunds.com", "https://fundcomapi.eastmoney.com"];
  const list = codes2.filter(Boolean);
  for (const host of hosts) {
    try {
      const { body: body2 } = await request(`${host}/mm/newCore/FundValuationLast`, {
        searchParams: {
          FCODES: list.join(","),
          FIELDS
        },
        headers: {
          "Referer": "https://h5.1234567.com.cn/",
          "User-Agent": "Mozilla/5.0"
        },
        responseType: "json"
      });
      if (Array.isArray(body2?.data) && body2.data.length) {
        return body2.data.map((item) => {
          const nav = item.NAV === null || item.NAV === void 0 ? "" : String(item.NAV);
          const isCurrency = item.FUNDTYPE === "005";
          return {
            fundcode: item.FCODE,
            name: item.SHORTNAME,
            // 主动型基金数据侧不再提供估值时 GSZ/GSZZL/GZTIME 为 null，保留净值信息
            gsz: isCurrency ? "1.0000" : item.GSZ === null || item.GSZ === void 0 ? nav : String(item.GSZ),
            gszzl: item.GSZZL === null || item.GSZZL === void 0 ? "" : String(item.GSZZL),
            gztime: item.GZTIME || "",
            dwjz: isCurrency ? "1.0000" : nav,
            jzrq: item.PDATE || "",
            // 货币基金的单位净值恒为 1，持有金额/收益要按 1 计算
            isCurrency,
            // 最近一个交易日公布的涨跌幅（百分比）
            navchgrt: item.NAVCHGRT === null || item.NAVCHGRT === void 0 ? "" : String(item.NAVCHGRT)
          };
        });
      }
    } catch (error) {
    }
  }
  return [];
}
async function FromEastmoney(code) {
  try {
    const { body } = await request(`https://fundgz.1234567.com.cn/js/${code}.js`, {
      responseType: "text"
    });
    if (body.startsWith("jsonpgz")) {
      const fund = eval(body);
      if (fund === void 0 || fund.gsz === "" || Number.isNaN(Number(fund.gszzl))) {
        return await GetEtfFundHourFromEastMoney(code);
      } else {
        return fund;
      }
    } else {
      return await GetFundFromMobileApi(code);
    }
  } catch (error) {
    try {
      return await GetEtfFundHourFromEastMoney(code);
    } catch (e) {
      return await GetFundFromMobileApi(code);
    }
  }
}
async function GetFundFromMobileApi(code2) {
  try {
    const { body: body2 } = await request("https://fundmobapi.eastmoney.com/FundMNewApi/FundMNFInfo", {
      searchParams: {
        pageIndex: 1,
        pageSize: 1,
        plat: "Android",
        appType: "ttjj",
        product: "EFund",
        Version: 1,
        deviceid: "1",
        Fcodes: code2
      },
      headers: {
        "Referer": "https://mpservice.com/",
        "User-Agent": "Mozilla/5.0"
      },
      responseType: "json"
    });
    const data2 = body2?.Datas?.[0];
    if (!data2 || !data2.NAV) {
      return;
    }
    const hasEstimate = !!data2.GSZ && !!data2.GSZZL;
    return {
      fundcode: data2.FCODE,
      name: data2.SHORTNAME,
      jzrq: data2.PDATE || "",
      dwjz: data2.NAV,
      gsz: hasEstimate ? data2.GSZ : data2.NAV,
      gszzl: hasEstimate ? data2.GSZZL : "",
      gztime: hasEstimate ? data2.GZTIME || "" : ""
    };
  } catch (error) {
    return;
  }
}
async function FromTencent(code2) {
  try {
    const {
      body: { data: data2 }
    } = await request("https://web.ifzq.gtimg.cn/fund/newfund/fundSsgz/getSsgz", {
      searchParams: {
        app: "web",
        symbol: `jj${code2}`
      },
      responseType: "json"
    });
    const { yesterdayDwjz, code: status, data: list, date: gzrq } = data2;
    if (status === -1) {
      return;
    }
    const [time2, ssgsz] = list.pop();
    const { body: body2 } = await request(`https://gu.qq.com/jj${code2}`, {
      responseType: "text"
    });
    const $2 = cheerio.load(body2);
    const dwjz2 = yesterdayDwjz;
    const name = $2(".title .col_1").text();
    const jzrq = $2("#main3").text();
    const gsz2 = $2("#main5").text() || ssgsz;
    const gzTime = `${time2.slice(0, 2)}:${time2.slice(2)}`;
    const gszzl2 = NP.times(NP.divide(NP.minus(gsz2, dwjz2), dwjz2), 100).toFixed(2);
    return {
      name,
      dwjz: dwjz2,
      fundcode: code2,
      gztime: `${gzrq} ${gzTime}`,
      jzrq,
      gsz: gsz2,
      gszzl: gszzl2
    };
  } catch (error) {
    return;
  }
}
async function FromFund123(code) {
  try {
    const { body: html, headers } = await request(`https://www.fund123.cn/matiaria`, {
      responseType: "text",
      searchParams: {
        fundCode: code
      }
    });
    const $ = cheerio.load(html);
    const script = $("script").eq(2).html();
    const fixscript = script?.replace(/window\.context/g, "const o");
    const context = eval(`(() => {
      ${fixscript}
      return o;
    })()`);
    const {
      csrf,
      materialInfo: {
        productId,
        fundCode,
        fundBrief: { fundNameAbbr },
        titleInfo: { netValue, netValueDate, dayOfGrowth }
      }
    } = context;
    const cookies = headers;
    const now = dayjs();
    const res = await request(`https://www.fund123.cn/api/fund/queryFundEstimateIntraday`, {
      method: "POST",
      searchParams: {
        _csrf: csrf
      },
      headers: {
        "cookie": cookies?.join(""),
        "content-type": "application/json"
      },
      body: JSON.stringify({
        startTime: now.format("YYYY-MM-DD"),
        endTime: now.add(1, "day").format("YYYY-MM-DD"),
        limit: 200,
        productId,
        format: true,
        source: "WEALTHBFFWEB"
      }),
      responseType: "json"
    });
    const { body } = res;
    const last = body.list.pop();
    const gzData = dayjs(last.time).format("MM-DD");
    let dwjz = netValue;
    if (netValueDate === gzData) {
      dwjz = String(NP.divide(netValue, NP.divide(NP.plus(100, dayOfGrowth), 100)));
    }
    const result = {
      name: fundNameAbbr,
      fundcode: fundCode,
      gztime: dayjs(last.time).format("YYYY-MM-DD HH:mm"),
      gsz: last.forecastNetValue,
      gszzl: (Number(last.forecastGrowth) * 100).toFixed(2),
      jzrq: `${now.year()}-${netValueDate}`,
      dwjz
    };
    return result;
  } catch (error) {
    return await GetQDIIFundFromFund123(code);
  }
}
async function FromFund10jqka(code) {
  try {
    const { body } = await request(`https://fund.10jqka.com.cn/data/client/myfund/${code}`, {
      responseType: "json"
    });
    const data = body.data.pop();
    const now = /* @__PURE__ */ new Date();
    const { body: script } = await request("https://gz-fund.10jqka.com.cn/", {
      responseType: "text",
      searchParams: {
        module: "api",
        controller: "index",
        action: "chart",
        info: `vm_fd_${data.hqcode}`,
        _: Date.now(),
        start: dayjs(now).format("MMDD")
      }
    });
    const string = eval(`(()=>{
      const ${script};
      return vm_fd_${data.hqcode};
    })()`);
    const [info, _dwjz, gsinfo] = string.split("~");
    const gzdata = info.split("|").pop();
    const last = gsinfo.split(";").pop();
    const [time, gsz, dwjz, zero] = last.split(",");
    const gszzl = NP.divide(NP.minus(gsz, dwjz), dwjz, 0.01).toFixed(2);
    return {
      name: data.name,
      fundcode: data.code,
      gztime: `${gzdata} ${time.slice(0, 2)}:${time.slice(2)}`,
      gszzl,
      jzrq: data.enddate,
      dwjz: data.net,
      gsz
    };
  } catch (error) {
    return await GetQDIIFundFromFund10jqka(code);
  }
}
async function GetEstimatedFromEastmoney(code2) {
  try {
    const { body: body2 } = await request(`https://j4.dfcfw.com/charts/pic6/${code2}.png`, {
      responseType: "arraybuffer"
    });
    const b64encoded = fromUint8Array(new Uint8Array(body2));
    return `data:image/png;base64,${b64encoded}`;
  } catch (error) {
    return;
  }
}
async function GetInverstStyleFromEastmoney(code2) {
  try {
    const { body: body2 } = await request(`https://j3.dfcfw.com/images/InvestStyle/${code2}.png`, {
      responseType: "arraybuffer"
    });
    const b64encoded = fromUint8Array(new Uint8Array(body2));
    return `data:image/png;base64,${b64encoded}`;
  } catch (error) {
    return;
  }
}
async function GetStockWareHouseFromEastmoney(code2, stockCodes) {
  try {
    const { body: html2 } = await request(`https://fund.eastmoney.com/${code2}.html`, { responseType: "text" });
    const $2 = cheerio.load(html2);
    const secids = (stockCodes || []).join(",") || "";
    const tors = $2("#quotationItem_DataTable").find("#position_shares").find("tr > td:nth-child(2)").text().split("%");
    const {
      body: { data: data2 }
    } = await request("https://push2.eastmoney.com/api/qt/ulist.np/get", {
      searchParams: {
        fields: "f2,f3,f12,f13,f14",
        fltt: 2,
        secids
      },
      responseType: "json"
    });
    const {
      diff
    } = data2;
    const result2 = diff.map((item, index) => {
      return {
        zxz: item.f2,
        name: item.f14,
        market: item.f13,
        code: item.f12,
        zdf: item.f3,
        ccb: tors[index]
        // 持仓比
      };
    });
    return result2;
  } catch (error) {
    return [];
  }
}
async function GetSecuritiesWareHouseFromEastmoney(code2, securitiesCodes) {
  try {
    const { body: html2 } = await request(`https://fund.eastmoney.com/${code2}.html`, { responseType: "text" });
    const $2 = cheerio.load(html2);
    const secids = securitiesCodes || "";
    const tors = $2("#quotationItem_DataTable").find("#position_bonds").find("tr > td:nth-child(2)").text().split("%");
    const {
      body: { data: data2 }
    } = await request("https://push2.eastmoney.com/api/qt/ulist.np/get", {
      searchParams: {
        fields: "f2,f3,f12,f13,f14",
        fltt: 2,
        secids
      },
      responseType: "json"
    });
    const {
      diff
    } = data2;
    const result2 = diff.map((item, index) => {
      return {
        zxz: item.f2,
        name: item.f14,
        market: item.f13,
        code: item.f12,
        zdf: item.f3,
        ccb: tors[index]
        // 持仓比
      };
    });
    return result2;
  } catch (error) {
    return [];
  }
}
async function GetFundDetailFromEastmoney(code2) {
  try {
    const { body: body2 } = await request(`https://fund.eastmoney.com/pingzhongdata/${code2}.js`, {
      responseType: "text"
    });
    const response = Parsepingzhongdata(body2);
    return response;
  } catch (error) {
    return;
  }
}
async function GetFundPerformanceFromEastmoney(code2, type2) {
  try {
    const {
      body: { Data }
    } = await request(`https://api.fund.eastmoney.com/pinzhong/LJSYLZS`, {
      searchParams: {
        fundCode: code2,
        indexcode: "000300",
        type: type2
      },
      headers: {
        Referer: "https://fund.eastmoney.com/"
      },
      responseType: "json"
    });
    const result2 = Data;
    return result2;
  } catch (error) {
    return [];
  }
}
async function GetRemoteFundsFromEastmoney() {
  try {
    const { body: body2 } = await request("https://fund.eastmoney.com/js/fundcode_search.js", { responseType: "text" });
    return ParseRemoteFunds(body2);
  } catch (error) {
    return [];
  }
}
async function GetFixFromEastMoney(code2) {
  try {
    const { body: html2 } = await request(`https://fund.eastmoney.com/${code2}.html`, { responseType: "text" });
    const $2 = cheerio.load(html2);
    const isCurrency = $2(".sp01").find("a").text().includes("\u6BCF\u4E07\u4EFD\u6536\u76CA");
    const fixZzl = $2(".fix_zzl").text()?.replace(/[^0-9/./-]/g, "") || "0";
    const fixDate = $2(".fix_date").text()?.replace(/[^0-9/-]/g, "");
    const fixDwjz = $2(".fix_dwjz").text()?.replace(/[^0-9/.]/g, "") || "0";
    const fixName = $2(".fix_fname").text();
    const result2 = {
      code: code2,
      fixName,
      fixDwjz: isCurrency ? "1.0000" : fixDwjz,
      fixZzl: isCurrency ? (Number(fixDwjz) / 1e4).toFixed(2) : fixZzl,
      fixDate,
      isCurrency
    };
    return result2;
  } catch (error) {
    return;
  }
}
async function GetFundManagerDetailFromEastMoney(code2) {
  try {
    const { body: html2 } = await request(`https://fund.eastmoney.com/manager/${code2}.html`, { responseType: "text" });
    const $2 = cheerio.load(html2);
    const description = $2('meta[name="description"]').attr("content") || "";
    const table = $2(".content_in").find(".ftrs")[0];
    const manageHistoryFunds = $2(table).find("tbody tr").toArray().map((tr) => {
      const [code3, name, unknow1, type2, unknow2, date, days, rzhb] = $2(tr).find("td").toArray().map((td) => $2(td).text());
      return {
        code: code3,
        name,
        type: type2,
        date,
        days,
        rzhb
      };
    });
    return {
      manageHistoryFunds,
      description
    };
  } catch (error) {
    return {
      manageHistoryFunds: [],
      description: ""
    };
  }
}
async function GetQDIIFundFromEastMoney(code2) {
  try {
    const { fixDwjz, fixName, fixDate, fixZzl } = await GetFixFromEastMoney(code2);
    return {
      name: fixName,
      dwjz: fixDwjz,
      fundcode: code2,
      gztime: "",
      jzrq: `${(/* @__PURE__ */ new Date()).getFullYear()}-${fixDate}`,
      gsz: fixDwjz,
      gszzl: ""
    };
  } catch (error) {
    return;
  }
}
async function GetEtfFundHourFromEastMoney(code2) {
  try {
    const { body: body2 } = await request("https://push2.eastmoney.com/api/qt/stock/get", {
      searchParams: {
        invt: 2,
        fltt: 1,
        fields: "f58,f107,f57,f43,f59,f169,f170,f152,f46,f60,f44,f45,f47,f48,f19,f17,f531,f15,f13,f11,f20,f18,f16,f14,f12,f39,f37,f35,f33,f31,f40,f38,f36,f34,f32,f211,f212,f213,f214,f215,f210,f209,f208,f207,f206,f161,f49,f171,f50,f86,f168,f108,f167,f71,f292,f51,f52,f191,f192,f452",
        secid: `${code2.startsWith("51") ? 1 : 0}.${code2}`,
        wbp2u: "|0|0|0|web",
        _: Date.now()
      },
      responseType: "json"
    });
    if (body2.data.f58.toLocaleLowerCase().includes("etf")) {
      return {
        name: body2.data.f58,
        dwjz: NP.divide(Number(body2.data.f60), 1e3).toFixed(4),
        fundcode: code2,
        gztime: dayjs(body2.data.f86 * 1e3).format("YYYY-MM-DD HH:mm"),
        jzrq: `${(/* @__PURE__ */ new Date()).getFullYear()}-\u6628\u6536`,
        gsz: NP.divide(Number(body2.data.f43 === "-" ? body2.data.f60 : body2.data.f43), 1e3).toString(),
        // 未开盘用昨收做估值
        gszzl: NP.divide(Number(body2.data.f170 === "-" ? 0 : body2.data.f170), 100).toFixed(2)
        // 未开盘，增长率为0
      };
    } else {
      throw Error("\u4E0D\u662FETF\u57FA\u91D1");
    }
  } catch (error) {
    return await GetQDIIFundFromEastMoney(code2);
  }
}
async function GetQDIIFundFromFund123(code) {
  try {
    const { body: html } = await request(`https://www.fund123.cn/matiaria`, {
      responseType: "text",
      searchParams: {
        fundCode: code
      }
    });
    const $ = cheerio.load(html);
    const script = $("script").eq(2).html();
    const fixscript = script?.replace(/window\.context/g, "const o");
    const context = eval(`(() => {
      ${fixscript}
      return o;
    })()`);
    const {
      csrf,
      materialInfo: {
        productId,
        fundCode,
        fundBrief: { fundNameAbbr },
        titleInfo: { netValue, netValueDate, dayOfGrowth }
      }
    } = context;
    const now = dayjs();
    const result = {
      name: fundNameAbbr,
      fundcode: fundCode,
      gztime: "",
      gsz: netValue,
      gszzl: "",
      jzrq: `${now.year()}-${netValueDate}`,
      dwjz: netValue
    };
    return result;
  } catch (error) {
    return;
  }
}
async function GetQDIIFundFromFund10jqka(code2) {
  try {
    const { body: body2 } = await request(`https://fund.10jqka.com.cn/data/client/myfund/${code2}`, {
      responseType: "json"
    });
    const data2 = body2.data.pop();
    return {
      name: data2.name,
      fundcode: data2.code,
      gztime: "",
      gszzl: "",
      jzrq: data2.enddate,
      dwjz: data2.fundtype === "\u8D27\u5E01\u578B" ? "1.0000" : data2.net,
      // FIXME:货币基金无法获取单位净值，统一按 1.0000 处理
      gsz: data2.net
    };
  } catch (error) {
    return;
  }
}
async function GetAutomaticPlanFromEastmoney(type2) {
  try {
    const { body: html2 } = await request("https://fund.eastmoney.com/api/Dtshph.ashx", {
      responseType: "text",
      searchParams: {
        c: "dwjz",
        t: type2,
        s: "desc",
        issale: 1,
        page: 1,
        psize: 200,
        _: Date.now()
      }
    });
    const $2 = cheerio.load(html2);
    const data2 = $2("tbody tr").toArray().map((tr) => {
      const [checkbox, no, code2, name, more, dwjz2, jzrq, y1, y2, y3, y5, star] = $2(tr).find("td").toArray().map((td) => $2(td).text());
      return {
        code: code2,
        name,
        dwjz: dwjz2,
        jzrq,
        y1,
        y2,
        y3,
        y5,
        star
      };
    });
    return data2;
  } catch (error) {
    return [];
  }
}
async function GetRankDataFromEasemoney(type) {
  try {
    const now = /* @__PURE__ */ new Date();
    const { body } = await request("https://fund.eastmoney.com/data/rankhandler.aspx", {
      responseType: "text",
      headers: {
        Referer: "https://fund.eastmoney.com/data/fundranking.html"
      },
      searchParams: {
        op: "ph",
        dt: "kf",
        ft: type,
        rs: "",
        gs: 0,
        sc: "1yzf",
        st: "desc",
        qdii: "",
        tabSubtype: ",,,,,",
        pi: 1,
        pn: 200,
        dx: 1,
        sd: `${now.getFullYear() - 1}-${now.getMonth() + 1}-${now.getDate()}`,
        ed: `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
      }
    });
    return eval(`(() => {
      ${body}
      return rankData.datas;
    })()`);
  } catch (error) {
    return [];
  }
}
async function GetFundRatingFromEasemoney() {
  try {
    const { body: html } = await request("https://fund.eastmoney.com/data/fundrating.html", { responseType: "text" });
    const $ = cheerio.load(html);
    const script = $("#fundinfo").find("script").html();
    const fundinfos = eval(`(() => {
      ${script}
      return fundinfos;
    })()`);
    const result = fundinfos.split("_").map((item) => {
      const [code2, name, type2, manager, v1, jj, v2, totalFullStar, v3, v4, zsStar, v5, szStar, v6, v7, v8, jaStar] = item.split("|");
      const total = 0 + Number(szStar || 0) + Number(zsStar || 0) + Number(jaStar || 0);
      return { code: code2, name, type: type2, szStar, zsStar, jaStar, total };
    });
    result.sort((a, b) => b.total - a.total);
    return result;
  } catch (error) {
    return [];
  }
}
async function GetIndustryRateFromEaseMoney(code2) {
  try {
    const { body: body2 } = await request(`https://fundmobapi.eastmoney.com/FundMNewApi/FundMNInverstPosition`, {
      searchParams: {
        product: "EFund",
        FCODE: code2,
        deviceid: 1,
        version: "6.2.7",
        plat: "Android"
      },
      responseType: "json"
    });
    return {
      stocks: body2.Datas?.fundStocks || [],
      expansion: body2.Expansion || ""
    };
  } catch (error) {
    return {
      stocks: [],
      expansion: ""
    };
  }
}
async function GetTodayListFromEastmoney(type2) {
  try {
    const { body: body2 } = await request("https://api.fund.eastmoney.com/FundGuZhi/GetFundGZList", {
      searchParams: {
        type: type2,
        sort: 3,
        orderType: "desc",
        canbuy: 0,
        pageIndex: 1,
        pageSize: 200,
        _: Date.now()
      },
      headers: {
        Referer: "ttp://fund.eastmoney.com/"
      },
      responseType: "json"
    });
    const data2 = body2.Data.list;
    return data2;
  } catch (error) {
    return [];
  }
}
async function GetFundInfoByNameFromEaseMoney(name) {
  try {
    const { body: body2 } = await request(`https://fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx`, {
      searchParams: {
        m: "1",
        key: name,
        _: Date.now()
      },
      responseType: "json"
    });
    return {
      name: body2.Datas[0].NAME,
      code: body2.Datas[0].CODE,
      dwjz: body2.Datas[0].FundBaseInfo.DWJZ
    };
  } catch {
    return;
  }
}

// stub-adpters.ts
async function ChokeGroupAdapter(collectors, slice = 1, delay = 0) {
  const groups = [];
  collectors.forEach((collector, index) => {
    const groupIndex = Math.floor(index / slice);
    groups[groupIndex] = groups[groupIndex] || [];
    groups[groupIndex].push(collector);
  });
  const result2 = [];
  for (const group of groups) {
    const items = await Promise.all(group.map((collector) => collector()));
    result2.push(...items);
    if (delay) await new Promise((r) => setTimeout(r, delay));
  }
  return result2;
}

// ../fund-pilot/src/renderer/helpers/fund.ts
function ToMMDD(raw) {
  const value = (raw || "").trim();
  if (!value) {
    return "";
  }
  const matched = value.match(/(?:\d{4}-)?(\d{1,2})-(\d{1,2})/);
  return matched ? `${matched[1].padStart(2, "0")}-${matched[2].padStart(2, "0")}` : "";
}
function HasTodayData(fund2) {
  const fixDate = ToMMDD(fund2.fixDate) || ToMMDD(fund2.jzrq);
  if (fixDate) {
    return true;
  }
  return !!isValidEstimate(fund2);
}
function isValidEstimate(fund2) {
  const raw = (fund2.gztime || "").trim();
  if (!raw || !/\d{2}:\d{2}/.test(raw)) {
    return false;
  }
  if (!NotEmpty(fund2.gszzl) || fund2.gszzl === "" || !Number.isFinite(Number(fund2.gszzl))) {
    return false;
  }
  return !!fund2.gsz && fund2.gsz !== "" && Number.isFinite(Number(fund2.gsz));
}
function isEstimateToday(fund2) {
  const raw = (fund2.gztime || "").trim();
  if (!raw) {
    return false;
  }
  if (!/\d{2}:\d{2}/.test(raw)) {
    return false;
  }
  const matched = raw.match(/(\d{4}-)?(\d{1,2})-(\d{1,2})/);
  if (!matched) {
    return false;
  }
  const date = `${matched[2].padStart(2, "0")}-${matched[3].padStart(2, "0")}`;
  if (date !== dayjs2().format("MM-DD")) {
    return false;
  }
  const time2 = raw.match(/(\d{1,2}):(\d{2})\s*$/);
  if (time2) {
    const now3 = dayjs2();
    const minutes = Number(time2[1]) * 60 + Number(time2[2]);
    if (minutes > now3.hour() * 60 + now3.minute() + 5) {
      return false;
    }
  }
  return true;
}
async function GetFixFunds(funds2) {
  const collectors = funds2.filter(({ fixDate, jzrq }) => ToMMDD(fixDate) !== ToMMDD(jzrq)).map(
    ({ fundcode }) => () => fund_exports.GetFixFromEastMoney(fundcode)
  );
  const list = await ChokeGroupAdapter(collectors, 3, 500);
  return list.filter(NotEmpty);
}
function applyLatestFix(fund2) {
  const jzrq = ToMMDD(fund2.jzrq);
  if (!jzrq) {
    return;
  }
  const navchgrt = fund2.navchgrt;
  if (navchgrt === void 0 || navchgrt === "" || !Number.isFinite(Number(navchgrt))) {
    return;
  }
  if (!fund2.dwjz || !Number.isFinite(Number(fund2.dwjz))) {
    return;
  }
  fund2.fixDate = jzrq;
  fund2.fixDwjz = fund2.dwjz;
  fund2.fixZzl = String(navchgrt);
}
async function GetFunds(config2, fundApiTypeSetting) {
  const codes2 = config2.map(({ code: code2 }) => code2).filter(Boolean);
  if ((fundApiTypeSetting === 0 /* Eastmoney */ || fundApiTypeSetting === 4 /* Sina */) && codes2.length) {
    const [valuations, batchSinaEstimates] = await Promise.all([
      fund_exports.GetValuationsFromEastmoney(codes2),
      fund_exports.GetEstimatesFromSina(codes2)
    ]);
    let sinaEstimates = batchSinaEstimates;
    if (!sinaEstimates.length && codes2.length) {
      const estimates = await ChokeGroupAdapter(
        codes2.map(
          (code2) => async () => {
            const estimate = await fund_exports.GetEstimateFromSina(code2, 2);
            if (!estimate) {
              return void 0;
            }
            return {
              fundcode: code2,
              gsz: estimate.gsz,
              gszzl: estimate.gszzl,
              gztime: estimate.gztime,
              estimateSource: "sina"
            };
          }
        ),
        3,
        100
      );
      sinaEstimates = estimates.filter(NotEmpty);
    }
    const valuationMap = GetCodeMap(valuations, "fundcode");
    const sinaMap = GetCodeMap(sinaEstimates, "fundcode");
    const resolvedMap = {};
    const missing = [];
    codes2.forEach((code2) => {
      const valuation = valuationMap[code2];
      const sina = sinaMap[code2];
      if (!valuation && !sina) {
        missing.push(code2);
        return;
      }
      const fund2 = {
        // 保留天天基金返回的 isCurrency / navchgrt 等字段
        ...valuation || {},
        fundcode: code2,
        name: valuation?.name || sina?.name || "",
        dwjz: valuation?.dwjz || sina?.dwjz || "",
        jzrq: valuation?.jzrq || "",
        gsz: valuation?.gsz || "",
        gszzl: valuation?.gszzl || "",
        gztime: valuation?.gztime || ""
      };
      const estimate = valuation && isValidEstimate(valuation) ? valuation : sina && isValidEstimate(sina) ? sina : void 0;
      if (estimate) {
        fund2.gsz = estimate.gsz;
        fund2.gszzl = estimate.gszzl;
        fund2.gztime = estimate.gztime || "";
        fund2.estimateSource = estimate === valuation ? "eastmoney" : "sina";
      } else {
        fund2.gszzl = "";
        fund2.gztime = "";
        fund2.estimateSource = void 0;
      }
      fund2.gsz = fund2.gsz || fund2.dwjz || "";
      applyLatestFix(fund2);
      resolvedMap[code2] = fund2;
    });
    if (missing.length) {
      const fallback = await ChokeGroupAdapter(
        missing.map((code2) => () => GetFund(code2, fundApiTypeSetting)),
        3,
        300
      );
      fallback.filter(NotEmpty).forEach((fund2) => {
        resolvedMap[fund2.fundcode] = fund2;
      });
    }
    return codes2.map((code2) => resolvedMap[code2]).filter(NotEmpty);
  }
  const collectors = config2.map(
    ({ code: code2 }) => () => GetFund(code2, fundApiTypeSetting)
  );
  const load2 = () => {
    switch (fundApiTypeSetting) {
      case 1 /* Tencent */:
        return ChokeGroupAdapter(collectors, 3, 300);
      case 2 /* Ant */:
        return ChokeGroupAdapter(collectors, 4, 400);
      case 3 /* Fund10jqka */:
        return ChokeGroupAdapter(collectors, 5, 500);
      case 0 /* Eastmoney */:
      default:
        return ChokeGroupAdapter(collectors, 5, 500);
    }
  };
  const list = await load2();
  return list.filter(NotEmpty);
}
async function GetFund(code2, fundApiTypeSetting) {
  switch (fundApiTypeSetting) {
    case 1 /* Tencent */:
      return fund_exports.FromTencent(code2);
    case 2 /* Ant */:
      return fund_exports.FromFund123(code2);
    case 3 /* Fund10jqka */:
      return fund_exports.FromFund10jqka(code2);
    case 4 /* Sina */:
      return GetFundFromSina(code2);
    case 0 /* Eastmoney */:
    default:
      return fund_exports.FromEastmoney(code2);
  }
}
async function GetFundFromSina(code2) {
  const [estimate, fix] = await Promise.all([
    fund_exports.GetEstimateFromSina(code2, 2),
    fund_exports.GetFixFromEastMoney(code2)
  ]);
  if (!estimate && !fix) {
    return;
  }
  const dwjz2 = fix?.fixDwjz || "";
  return {
    fundcode: code2,
    name: fix?.fixName || "",
    dwjz: dwjz2,
    jzrq: fix?.fixDate || "",
    gsz: estimate?.gsz || dwjz2,
    gszzl: estimate?.gszzl || "",
    gztime: estimate?.gztime || "",
    estimateSource: estimate ? "sina" : void 0
  };
}
function CalcFund(fund2, codeMap2) {
  const config2 = codeMap2[fund2.fundcode];
  const cyfe = config2?.cyfe || 0;
  const cbj = config2?.cbj;
  const memo = config2?.memo;
  const today2 = dayjs2().format("MM-DD");
  const navDate = ToMMDD(fund2.jzrq);
  const fixDate = ToMMDD(fund2.fixDate) || navDate;
  const estimateDate = ToMMDD(fund2.gztime);
  const isFixToday = !!fixDate && fixDate === today2 && !!fund2.fixDwjz;
  const hasEstimate = !isFixToday && estimateDate === today2 && NotEmpty(fund2.gsz) && fund2.gsz !== "" && Number.isFinite(Number(fund2.gsz));
  const isLatestDay = !isFixToday && !hasEstimate && !!fixDate && !!fund2.fixDwjz;
  const isFix = isFixToday || isLatestDay;
  const hasTodayData = isFix || hasEstimate;
  const dwjz2 = isFix ? fund2.fixDwjz : fund2.dwjz || fund2.gsz || "";
  const prevDwjz = (() => {
    if (!isFix) {
      return fund2.dwjz;
    }
    const zzl = Number(fund2.fixZzl);
    if (Number.isFinite(zzl) && zzl !== 0) {
      return Number(NP2.divide(fund2.fixDwjz, NP2.plus(1, NP2.divide(zzl, 100))).toFixed(4));
    }
    return fund2.dwjz || fund2.fixDwjz;
  })();
  const gsz2 = isFix ? fund2.fixDwjz : hasEstimate ? fund2.gsz : dwjz2;
  const bjz = hasTodayData ? NP2.minus(gsz2, prevDwjz) || 0 : 0;
  const jrsygz = hasTodayData ? NP2.times(cyfe, bjz) : 0;
  const gszz = NP2.times(gsz2, cyfe);
  const cyje = NP2.times(dwjz2, cyfe);
  const cbje = cbj && NP2.times(cbj, cyfe);
  const cysyl = cbj && cbj > 0 ? Number(((Number(dwjz2) - cbj) / cbj * 100).toFixed(4)) : void 0;
  const cysy = cbj && NP2.times(NP2.minus(dwjz2, cbj), cyfe);
  const gszzl2 = isFix ? fund2.fixZzl : hasEstimate ? fund2.gszzl : "";
  const gscysyl = cbj && cbj > 0 && hasTodayData ? ((Number(gsz2) - cbj) / cbj * 100).toFixed(2) : "";
  return {
    ...fund2,
    cyfe,
    // 持有份额
    cbj,
    // 成本价
    memo,
    // 备注
    cbje,
    // 成本金额
    cyje,
    // 持有金额
    cysyl,
    // 持有收益率
    cysy,
    // 持有收益
    bjz,
    // 比较值
    jrsygz,
    // 今日收益估值
    gszz,
    // 估算
    isFix,
    // 是否展示已公布净值
    isFixToday,
    // 今日净值是否已公布
    isLatestDay,
    // 是否在展示最近一个已公布净值日的数据（未开市/非交易日）
    hasEstimate,
    // 今日是否有盘中估值
    hasTodayData,
    // 是否有可展示数据（今日估值或已公布净值）
    gsz: gsz2,
    // 估算值（最新）
    dwjz: dwjz2,
    // 单位净值（最新）
    prevDwjz,
    // 上一交易日净值（今日盈亏基准）
    gszzl: gszzl2,
    // 估算收益率
    gscysyl,
    // 估算持有收益率
    jzrq: isFix ? fixDate : navDate
    // 净值日期
  };
}
function CalcFunds(funds2 = [], codeMap2) {
  const [zje, gszje, sygz, cysy, cbje, todayCount] = funds2.reduce(
    ([a, b, c, d, e, f], fund2) => {
      const calcFundResult = CalcFund(fund2, codeMap2);
      const { jrsygz, gszz, cyje, cysy: cysy2, cbje: cbje2, hasTodayData } = calcFundResult;
      return [a + cyje, b + gszz, c + (jrsygz || 0), d + (cysy2 || 0), e + (cbje2 || 0), f + (hasTodayData ? 1 : 0)];
    },
    [0, 0, 0, 0, 0, 0]
  );
  const gssyl = zje ? NP2.times(NP2.divide(sygz, zje), 100) : 0;
  const cysyl = cbje ? NP2.times(NP2.divide(cysy, cbje), 100) : 0;
  return { zje, gszje, sygz, gssyl, cysy, cysyl, hasTodayData: todayCount > 0 };
}
function MergeFixFunds(funds2, fixFunds) {
  const cloneFunds = DeepCopy(funds2);
  const fixFundMap = GetCodeMap(fixFunds, "code");
  cloneFunds.forEach((fund2) => {
    const fixFund = fixFundMap[fund2.fundcode];
    if (fixFund) {
      fund2.fixZzl = fixFund.fixZzl;
      fund2.fixDate = fixFund.fixDate;
      fund2.fixDwjz = fixFund.fixDwjz;
    }
  });
  return cloneFunds;
}

// entry.ts
var codes = ["003095", "001717", "009689", "001323", "260108", "003598", "005827", "004698", "019000", "002833", "001438", "012920", "016665", "006551"];
var extra = ["161725", "000198"];
var config = [...codes, ...extra].map((code2, index) => ({
  code: code2,
  name: "",
  cyfe: 1e3,
  cbj: Number((0.8 + index * 0.13).toFixed(4))
}));
var codeMap = config.reduce((r, c, i) => {
  r[c.code] = { ...c, originSort: i };
  return r;
}, {});
var funds = await GetFunds(config, 0 /* Eastmoney */);
console.log("\u8BF7\u6C42\u6570\uFF1A", calls.length);
console.log("\u63A5\u53E3\uFF1A", [...new Set(calls.map((c) => new URL(c.url).host))].join(", "));
console.log("\n=== \u884C\u60C5\u6570\u636E ===");
for (const fund2 of funds) {
  const calc = CalcFund(fund2, codeMap);
  console.log(
    [
      fund2.fundcode,
      (fund2.name || "").slice(0, 14).padEnd(14),
      "\u51C0\u503C",
      fund2.dwjz,
      `(${fund2.jzrq})`,
      "\u4F30\u7B97",
      calc.gsz,
      `${calc.gszzl || "--"}%`,
      "\u65F6\u95F4",
      fund2.gztime || "--",
      "\u6765\u6E90",
      fund2.estimateSource || "--",
      "\u4ECA\u6536",
      calc.jrsygz.toFixed(2),
      "\u6301\u6536\u7387",
      calc.cysyl === void 0 ? "--" : calc.cysyl.toFixed(2) + "%",
      "\u4F30\u7B97\u6301\u6536\u7387",
      calc.gscysyl || "--"
    ].join(" | ")
  );
}
var sum = CalcFunds(funds, codeMap);
console.log("\n=== \u6C47\u603B ===", JSON.stringify(sum));
console.log("\n=== \u4ECA\u65E5\u51C0\u503C\uFF08IsFix\uFF09\u6821\u9A8C ===");
var fixes = await GetFixFunds(funds);
console.log("\u4FEE\u590D\u6570\u636E\uFF1A", fixes.length, fixes.slice(0, 2));
var merged = MergeFixFunds(funds, fixes);
for (const fund2 of merged.slice(0, 3)) {
  const calc = CalcFund(fund2, codeMap);
  console.log(fund2.fundcode, "isFix=", calc.isFix, "fixDate=", fund2.fixDate, "fixDwjz=", fund2.fixDwjz, "fixZzl=", fund2.fixZzl, "\u4ECA\u65E5\u6536\u76CA=", calc.jrsygz.toFixed(2));
}
console.log("\n=== isEstimateToday \u7528\u4F8B ===");
var today = /* @__PURE__ */ new Date();
var mmdd = `${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
var cases = [
  [`\u4ECA\u5929 15:03`, { gztime: `${today.getFullYear()}-${mmdd} 15:03` }],
  [`\u6628\u5929 15:03`, { gztime: `2020-01-01 15:03` }],
  [`\u5360\u4F4D\u503C`, { gztime: `${today.getFullYear()}-\u6682\u65E0\u4F30\u503C` }],
  [`\u7A7A`, { gztime: "" }],
  [`\u4ECA\u5929 23:59\uFF08\u672A\u6765\uFF09`, { gztime: `${today.getFullYear()}-${mmdd} 23:59` }]
];
for (const [name, fund2] of cases) {
  console.log(name, "=>", isEstimateToday(fund2), "| HasTodayData =>", HasTodayData({ ...fund2, gsz: "1.234" }));
}
var now2 = /* @__PURE__ */ new Date();
var pad = (n) => String(n).padStart(2, "0");
var todayMMDD = `${pad(now2.getMonth() + 1)}-${pad(now2.getDate())}`;
var nowHM = `${pad(now2.getHours())}:${pad(now2.getMinutes())}`;
var mkCodeMap = (cbj) => ({ "000001": { code: "000001", name: "", cyfe: 1e3, cbj, originSort: 0 } });
var show = (title, fund2) => {
  const c = CalcFund(fund2, mkCodeMap(0.9));
  console.log(title, JSON.stringify({
    isFix: c.isFix,
    isFixToday: c.isFixToday,
    isLatestDay: c.isLatestDay,
    hasEstimate: c.hasEstimate,
    hasTodayData: c.hasTodayData,
    dwjz: c.dwjz,
    gsz: c.gsz,
    prevDwjz: c.prevDwjz,
    gszzl: c.gszzl,
    jrsygz: c.jrsygz,
    gszz: c.gszz,
    cyje: c.cyje,
    cysyl: c.cysyl,
    gscysyl: c.gscysyl
  }));
};
show("\u76D8\u4E2D\u4F30\u503C  ", { fundcode: "000001", name: "\u6D4B\u8BD5", dwjz: "1.0000", jzrq: "12-01", gsz: "1.1000", gszzl: "10.00", gztime: `${now2.getFullYear()}-${todayMMDD} ${nowHM}`, estimateSource: "sina" });
show("\u4ECA\u65E5\u51C0\u503C  ", { fundcode: "000001", name: "\u6D4B\u8BD5", dwjz: "1.0000", jzrq: "12-01", gsz: "1.0000", gszzl: "", gztime: "", fixDate: todayMMDD, fixDwjz: "1.1000", fixZzl: "10.00" });
show("\u672A\u5F00\u5E02    ", { fundcode: "000001", name: "\u6D4B\u8BD5", dwjz: "1.0000", jzrq: "12-01", gsz: "1.0500", gszzl: "5.00", gztime: "2020-01-01 15:00" });
show("\u672A\u5F00\u5E02(\u6700\u8FD1\u51C0\u503C\u65E5)", { fundcode: "000001", name: "\u6D4B\u8BD5", dwjz: "1.8500", jzrq: "2026-12-01", gsz: "1.8500", gszzl: "0.00", gztime: "2026-12-01 15:00", fixDate: "12-01", fixDwjz: "1.8500", fixZzl: "-2.34" });
