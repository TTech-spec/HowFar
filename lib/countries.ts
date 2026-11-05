/**
 * Every country: ISO code, local currency and its main timezone.
 * Names come from the browser (Intl.DisplayNames) so they're always spelled right.
 */
const RAW =
  "AF:AFN:Asia/Kabul AL:ALL:Europe/Tirane DZ:DZD:Africa/Algiers AD:EUR:Europe/Andorra AO:AOA:Africa/Luanda AG:XCD:America/Antigua AR:ARS:America/Argentina/Buenos_Aires AM:AMD:Asia/Yerevan AU:AUD:Australia/Sydney AT:EUR:Europe/Vienna AZ:AZN:Asia/Baku " +
  "BS:BSD:America/Nassau BH:BHD:Asia/Bahrain BD:BDT:Asia/Dhaka BB:BBD:America/Barbados BY:BYN:Europe/Minsk BE:EUR:Europe/Brussels BZ:BZD:America/Belize BJ:XOF:Africa/Porto-Novo BT:BTN:Asia/Thimphu BO:BOB:America/La_Paz BA:BAM:Europe/Sarajevo BW:BWP:Africa/Gaborone BR:BRL:America/Sao_Paulo BN:BND:Asia/Brunei BG:BGN:Europe/Sofia BF:XOF:Africa/Ouagadougou BI:BIF:Africa/Bujumbura " +
  "CV:CVE:Atlantic/Cape_Verde KH:KHR:Asia/Phnom_Penh CM:XAF:Africa/Douala CA:CAD:America/Toronto CF:XAF:Africa/Bangui TD:XAF:Africa/Ndjamena CL:CLP:America/Santiago CN:CNY:Asia/Shanghai CO:COP:America/Bogota KM:KMF:Indian/Comoro CG:XAF:Africa/Brazzaville CD:CDF:Africa/Kinshasa CR:CRC:America/Costa_Rica CI:XOF:Africa/Abidjan HR:EUR:Europe/Zagreb CU:CUP:America/Havana CY:EUR:Asia/Nicosia CZ:CZK:Europe/Prague " +
  "DK:DKK:Europe/Copenhagen DJ:DJF:Africa/Djibouti DM:XCD:America/Dominica DO:DOP:America/Santo_Domingo EC:USD:America/Guayaquil EG:EGP:Africa/Cairo SV:USD:America/El_Salvador GQ:XAF:Africa/Malabo ER:ERN:Africa/Asmara EE:EUR:Europe/Tallinn SZ:SZL:Africa/Mbabane ET:ETB:Africa/Addis_Ababa " +
  "FJ:FJD:Pacific/Fiji FI:EUR:Europe/Helsinki FR:EUR:Europe/Paris GA:XAF:Africa/Libreville GM:GMD:Africa/Banjul GE:GEL:Asia/Tbilisi DE:EUR:Europe/Berlin GH:GHS:Africa/Accra GR:EUR:Europe/Athens GD:XCD:America/Grenada GT:GTQ:America/Guatemala GN:GNF:Africa/Conakry GW:XOF:Africa/Bissau GY:GYD:America/Guyana " +
  "HT:HTG:America/Port-au-Prince HN:HNL:America/Tegucigalpa HK:HKD:Asia/Hong_Kong HU:HUF:Europe/Budapest IS:ISK:Atlantic/Reykjavik IN:INR:Asia/Kolkata ID:IDR:Asia/Jakarta IR:IRR:Asia/Tehran IQ:IQD:Asia/Baghdad IE:EUR:Europe/Dublin IL:ILS:Asia/Jerusalem IT:EUR:Europe/Rome " +
  "JM:JMD:America/Jamaica JP:JPY:Asia/Tokyo JO:JOD:Asia/Amman KZ:KZT:Asia/Almaty KE:KES:Africa/Nairobi KI:AUD:Pacific/Tarawa KW:KWD:Asia/Kuwait KG:KGS:Asia/Bishkek LA:LAK:Asia/Vientiane LV:EUR:Europe/Riga LB:LBP:Asia/Beirut LS:LSL:Africa/Maseru LR:LRD:Africa/Monrovia LY:LYD:Africa/Tripoli LI:CHF:Europe/Vaduz LT:EUR:Europe/Vilnius LU:EUR:Europe/Luxembourg " +
  "MO:MOP:Asia/Macau MG:MGA:Indian/Antananarivo MW:MWK:Africa/Blantyre MY:MYR:Asia/Kuala_Lumpur MV:MVR:Indian/Maldives ML:XOF:Africa/Bamako MT:EUR:Europe/Malta MH:USD:Pacific/Majuro MR:MRU:Africa/Nouakchott MU:MUR:Indian/Mauritius MX:MXN:America/Mexico_City FM:USD:Pacific/Pohnpei MD:MDL:Europe/Chisinau MC:EUR:Europe/Monaco MN:MNT:Asia/Ulaanbaatar ME:EUR:Europe/Podgorica MA:MAD:Africa/Casablanca MZ:MZN:Africa/Maputo MM:MMK:Asia/Yangon " +
  "NA:NAD:Africa/Windhoek NR:AUD:Pacific/Nauru NP:NPR:Asia/Kathmandu NL:EUR:Europe/Amsterdam NZ:NZD:Pacific/Auckland NI:NIO:America/Managua NE:XOF:Africa/Niamey NG:NGN:Africa/Lagos KP:KPW:Asia/Pyongyang MK:MKD:Europe/Skopje NO:NOK:Europe/Oslo OM:OMR:Asia/Muscat " +
  "PK:PKR:Asia/Karachi PW:USD:Pacific/Palau PS:ILS:Asia/Gaza PA:PAB:America/Panama PG:PGK:Pacific/Port_Moresby PY:PYG:America/Asuncion PE:PEN:America/Lima PH:PHP:Asia/Manila PL:PLN:Europe/Warsaw PT:EUR:Europe/Lisbon PR:USD:America/Puerto_Rico QA:QAR:Asia/Qatar " +
  "RO:RON:Europe/Bucharest RU:RUB:Europe/Moscow RW:RWF:Africa/Kigali KN:XCD:America/St_Kitts LC:XCD:America/St_Lucia VC:XCD:America/St_Vincent WS:WST:Pacific/Apia SM:EUR:Europe/San_Marino ST:STN:Africa/Sao_Tome SA:SAR:Asia/Riyadh SN:XOF:Africa/Dakar RS:RSD:Europe/Belgrade SC:SCR:Indian/Mahe SL:SLE:Africa/Freetown SG:SGD:Asia/Singapore SK:EUR:Europe/Bratislava SI:EUR:Europe/Ljubljana SB:SBD:Pacific/Guadalcanal SO:SOS:Africa/Mogadishu ZA:ZAR:Africa/Johannesburg KR:KRW:Asia/Seoul SS:SSP:Africa/Juba ES:EUR:Europe/Madrid LK:LKR:Asia/Colombo SD:SDG:Africa/Khartoum SR:SRD:America/Paramaribo SE:SEK:Europe/Stockholm CH:CHF:Europe/Zurich SY:SYP:Asia/Damascus " +
  "TW:TWD:Asia/Taipei TJ:TJS:Asia/Dushanbe TZ:TZS:Africa/Dar_es_Salaam TH:THB:Asia/Bangkok TL:USD:Asia/Dili TG:XOF:Africa/Lome TO:TOP:Pacific/Tongatapu TT:TTD:America/Port_of_Spain TN:TND:Africa/Tunis TR:TRY:Europe/Istanbul TM:TMT:Asia/Ashgabat TV:AUD:Pacific/Funafuti " +
  "UG:UGX:Africa/Kampala UA:UAH:Europe/Kyiv AE:AED:Asia/Dubai GB:GBP:Europe/London US:USD:America/New_York UY:UYU:America/Montevideo UZ:UZS:Asia/Tashkent VU:VUV:Pacific/Efate VA:EUR:Europe/Vatican VE:VES:America/Caracas VN:VND:Asia/Ho_Chi_Minh YE:YER:Asia/Aden ZM:ZMW:Africa/Lusaka ZW:USD:Africa/Harare";

export type Country = { code: string; name: string; flag: string; currency: string; tz: string };

const flag = (code: string) => String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));

let cache: Country[] | null = null;
export function allCountries(): Country[] {
  if (cache) return cache;
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames(["en"], { type: "region" });
  } catch {}
  cache = RAW.split(" ")
    .map((e) => {
      const [code, currency, tz] = e.split(":");
      return { code, currency, tz, flag: flag(code), name: names?.of(code) ?? code };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return cache;
}

/** Countries people pick most often on HowFar, shown first. */
export const POPULAR = ["NG", "GH", "KE", "ZA", "GB", "US"];

export function allCurrencies() {
  return Array.from(new Set(allCountries().map((c) => c.currency).concat(["USD", "EUR", "GBP"]))).sort();
}
