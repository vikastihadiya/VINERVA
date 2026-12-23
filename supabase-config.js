/*
  VINERVA public browser configuration.
  Replace URL and anon/publishable key only. Never use service_role or secret keys.
  Phone OTP requires Phone provider + an SMS provider configured in Supabase Auth.
*/
const SUPABASE_URL = "https://tuafibenqwmcczokqlke.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_jsXrPuXQiyo5gLkWeJZTHA_bG8Wfowj";
if (!window.supabase) console.error("Supabase library did not load.");
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const VINERVA_SETTINGS = {
  whatsappNumber: "7088443473",       // digits with country code, e.g. 919876543210
  upiId: "vikastihadiya@oksbi",
  upiQrImageUrl: "",
  businessAddress: "Amroha / Dhanaura, Uttar Pradesh, India",
  mapUrl: "https://maps.google.com/?q=Dhanaura%2C+Uttar+Pradesh"
};
const money = value => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value||0));
