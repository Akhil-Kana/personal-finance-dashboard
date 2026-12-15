export const CATEGORIES = ["Housing","Groceries","Transportation","Vehicle","Utilities","Subscriptions","Dining","Health","Education","Wedding","Entertainment","Shopping","Income","Savings","Other"];
export const money = cents => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format((Number(cents)||0)/100);
export const toCents = value => {
  const n = Number(String(value).replace(/[$,\s]/g,""));
  if (!Number.isFinite(n)) throw new Error("Amount must be a valid number.");
  return Math.round(n * 100);
};
export const monthKey = date => String(date).slice(0,7);
export const monthLabel = key => new Date(`${key}-01T12:00:00`).toLocaleDateString("en-US",{month:"long",year:"numeric"});
export const id = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
export function validDate(value) {
  const s = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10) === s;
}
export function normalizeHeader(value) { return String(value).toLowerCase().replace(/[^a-z0-9]/g,""); }
export function parseCSV(text) {
  const rows=[]; let row=[], field="", quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i], next=text[i+1];
    if(quoted){ if(ch==='"'&&next==='"'){field+='"';i++;} else if(ch==='"') quoted=false; else field+=ch; }
    else if(ch==='"') quoted=true;
    else if(ch===","){row.push(field);field="";}
    else if(ch==="\n"){row.push(field);rows.push(row);row=[];field="";}
    else if(ch!=="\r") field+=ch;
  }
  if(quoted) throw new Error("The CSV contains an unclosed quoted field.");
  if(field.length||row.length){row.push(field);rows.push(row);}
  return rows.filter(r=>r.some(v=>String(v).trim()!==""));
}
export function categoryFor(description, amountCents) {
  if(amountCents>0) return "Income";
  const d=description.toLowerCase();
  const rules=[
    ["Housing",/rent|mortgage|landlord|property management/],
    ["Groceries",/grocery|supermarket|whole foods|trader joe|aldi|costco|target grocery/],
    ["Transportation",/uber|lyft|bus|metro|transit|train|parking|fare/],
    ["Vehicle",/gas station|fuel|shell|chevron|auto|car repair|oil change/],
    ["Utilities",/electric|water bill|internet|comcast|verizon|phone bill|utility/],
    ["Subscriptions",/netflix|spotify|hulu|disney\+|apple\.com\/bill|youtube premium|subscription/],
    ["Dining",/restaurant|cafe|coffee|doordash|grubhub|chipotle|mcdonald|starbucks/],
    ["Health",/pharmacy|clinic|medical|dentist|hospital/],
    ["Education",/tuition|university|college|textbook|school/],
    ["Wedding",/wedding|venue|florist|bridal/],
    ["Entertainment",/cinema|movie|concert|theater|steam games/],
    ["Shopping",/amazon|retail|mall|clothing|store/]
  ];
  for(const [category,regex] of rules) if(regex.test(d)) return category;
  return "Review";
}
export function fingerprint(t) {
  const desc=t.description.toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,80);
  return `${t.date}|${t.amountCents}|${desc}`;
}
export function parseTransactionRows(csvText) {
  const rows=parseCSV(csvText);
  if(rows.length<2) throw new Error("The CSV must contain a header row and at least one transaction.");
  const headers=rows[0].map(normalizeHeader);
  const find=names=>headers.findIndex(h=>names.includes(h));
  const dateI=find(["date","transactiondate","posteddate"]);
  const descI=find(["description","memo","payee","name","merchant"]);
  const amountI=find(["amount","transactionamount"]);
  const debitI=find(["debit","withdrawal"]);
  const creditI=find(["credit","deposit"]);
  if(dateI<0||descI<0||(amountI<0&&debitI<0&&creditI<0)) throw new Error("Required columns not found. Include date, description, and amount (or debit and credit).");
  const valid=[], errors=[];
  rows.slice(1).forEach((r,index)=>{
    const line=index+2, date=String(r[dateI]||"").trim(), description=String(r[descI]||"").trim();
    try{
      if(!validDate(date)) throw new Error("Invalid date; use YYYY-MM-DD.");
      if(!description) throw new Error("Description is required.");
      let amount;
      if(amountI>=0) amount=toCents(r[amountI]);
      else { const debit=debitI>=0&&r[debitI]?Math.abs(toCents(r[debitI])):0; const credit=creditI>=0&&r[creditI]?Math.abs(toCents(r[creditI])):0; amount=credit-debit; }
      if(amount===0) throw new Error("Amount cannot be zero.");
      const transaction={id:id(),date,description,amountCents:amount,category:categoryFor(description,amount),categorySource:"rule",createdAt:new Date().toISOString(),source:"csv"};
      transaction.fingerprint=fingerprint(transaction);
      valid.push(transaction);
    }catch(e){errors.push({line,message:e.message});}
  });
  return {valid,errors,totalRows:rows.length-1};
}
export function categoryTotals(transactions, period) {
  const totals={};
  transactions.filter(t=>!period||monthKey(t.date)===period).filter(t=>t.amountCents<0).forEach(t=>totals[t.category]=(totals[t.category]||0)+Math.abs(t.amountCents));
  return totals;
}
