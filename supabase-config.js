/*
  VINERVA Supabase configuration.
  1) Create a project at https://supabase.com
  2) Replace both placeholders with your Project URL and anon/public key.
  3) NEVER put a service_role key in browser code.
  4) Configure database tables and Row Level Security before launch.
*/
const SUPABASE_URL = "https://tuafibenqwmcczokqlke.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_jsXrPuXQiyo5gLkWeJZTHA_bG8Wfowj";

if (!window.supabase) {
  console.error("Supabase library did not load.");
}
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Replace these placeholders with your verified business payment details.
const VINERVA_SETTINGS = {
  whatsappNumber: "", // e.g. 919876543210 (country code + number, digits only)
  upiId: "",          // Add only after your business UPI is ready
  upiQrImageUrl: ""   // Optional public URL of your UPI QR image
};

const money = value => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 0
}).format(Number(value || 0));
