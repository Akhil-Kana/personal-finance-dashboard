import {storage} from "./storage.js";
import {CATEGORIES,money,toCents,parseTransactionRows,monthKey,monthLabel,categoryTotals,id} from "./domain.js";
import {TransactionService,BudgetService,AnalysisService,ForecastService,RetirementService,ObligationService} from "./services.js";

const txService=new TransactionService(), budgetService=new BudgetService(), analysis=new AnalysisService(), forecastService=new ForecastService(), retirementService=new RetirementService(), obligationService=new ObligationService();
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let currentEditId=null, toastTimer=null;
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),3200);}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function todayMonth(){return new Date().toISOString().slice(0,7);}
function currentMonthTransactions(rows){return rows.filter(t=>monthKey(t.date)===todayMonth());}
function setPage(page){$$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("#main").focus({preventScroll:true});if(page==="transactions")renderTransactions();if(page==="budgets")renderBudgets();if(page==="reports")renderReports();if(page==="planning")renderPlanning();if(page==="dashboard")renderDashboard();if(page==="settings")renderStorageStatus();}
document.addEventListener("click",e=>{const nav=e.target.closest("[data-page]");if(nav){setPage(nav.dataset.page);return;}const action=e.target.closest("[data-action]")?.dataset.action;if(action==="go-import"||action==="open-import"){setPage("transactions");$("#csv-file").focus();$("#import-panel").scrollIntoView({behavior:"smooth",block:"center"});}});
function populateCategories(){
  const opts=CATEGORIES.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
  ["#budget-category","#edit-category"].forEach(sel=>$(sel).innerHTML=opts);
  $("#filter-category").innerHTML='<option value="">All categories</option>'+opts;
}
function renderBarChart(container,totals){
  const entries=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
  if(!entries.length){container.className="category-bars empty";container.textContent="No expense data for this period.";return;}
  const max=Math.max(...entries.map(x=>x[1]),1);
  container.className="category-bars";
  container.innerHTML=entries.slice(0,8).map(([cat,value])=>`<div class="bar-row"><span>${escapeHTML(cat)}</span><div class="bar-track"><div class="bar-fill" style="width:${value/max*100}%"></div></div><span class="bar-value">${money(value)}</span></div>`).join("");
}
async function renderDashboard(){
  const rows=await txService.all(), monthRows=currentMonthTransactions(rows), income=monthRows.filter(t=>t.amountCents>0).reduce((s,t)=>s+t.amountCents,0), spending=monthRows.filter(t=>t.amountCents<0).reduce((s,t)=>s+Math.abs(t.amountCents),0);
  $("#stat-income").textContent=money(income);$("#stat-spending").textContent=money(spending);$("#stat-net").textContent=money(income-spending);$("#stat-review").textContent=rows.filter(t=>t.category==="Review").length;
  $("#stat-income-sub").textContent=monthRows.filter(t=>t.amountCents>0).length+" income records";$("#stat-spending-sub").textContent=monthRows.filter(t=>t.amountCents<0).length+" expense records";
  renderBarChart($("#dashboard-categories"),categoryTotals(rows,todayMonth()));
  const budgets=await budgetService.summaries(rows,todayMonth());
  $("#dashboard-budgets").className="stack";$("#dashboard-budgets").innerHTML=budgets.length?budgets.map(b=>`<div class="stack-item"><div><strong>${escapeHTML(b.category)}</strong><small>${money(b.spentCents)} of ${money(b.limitCents)}</small></div><span class="pill ${b.remainingCents<0?"danger":""}">${b.remainingCents<0?money(-b.remainingCents)+" over":money(b.remainingCents)+" left"}</span></div>`).join(""):'<p class="empty">No budgets set up yet.</p>';
  const anomalies=analysis.anomalies(rows).slice(-5).reverse();
  $("#dashboard-alerts").className="stack";$("#dashboard-alerts").innerHTML=anomalies.length?anomalies.map(a=>`<div class="stack-item"><div><strong>${escapeHTML(a.transaction.description)}</strong><small>${escapeHTML(a.category)} · average ${money(a.averageCents)}</small></div><span class="pill warning">${money(a.amountCents)}</span></div>`).join(""):'<p class="empty">No unusual transactions detected. At least three earlier transactions in a category are required.</p>';
  const monthRowsAll=rows.filter(t=>monthKey(t.date)===todayMonth()), insights=analysis.insights(rows,todayMonth());
  $("#dashboard-insights").className="stack";$("#dashboard-insights").innerHTML=insights.length?insights.slice(0,4).map(i=>`<div class="stack-item"><div><strong>${escapeHTML(i.title)}</strong><small>${escapeHTML(i.body)}</small></div></div>`).join(""):'<p class="empty">Not enough transaction history for reliable insights yet.</p>';
  const obligations=(await obligationService.all()).filter(o=>o.dueDate>=new Date().toISOString().slice(0,10)).slice(0,4);
  $("#dashboard-obligations").className="stack";$("#dashboard-obligations").innerHTML=obligations.length?obligations.map(o=>`<div class="stack-item"><div><strong>${escapeHTML(o.description)}</strong><small>${escapeHTML(o.type)} · due ${escapeHTML(o.dueDate)}</small></div><strong>${money(o.amountCents)}</strong></div>`).join(""):'<p class="empty">No upcoming obligations recorded.</p>';
}
async function renderTransactions(){
  const filters={from:$("#filter-from").value,to:$("#filter-to").value,min:$("#filter-min").value===""?null:toCents($("#filter-min").value),max:$("#filter-max").value===""?null:toCents($("#filter-max").value),category:$("#filter-category").value,search:$("#filter-search").value.trim().toLowerCase()};
  let rows;try{rows=await txService.filtered(filters);}catch(e){toast(e.message);return;}
  const body=$("#transaction-rows");
  body.innerHTML=rows.length?rows.map(t=>`<tr><td>${escapeHTML(t.date)}</td><td>${escapeHTML(t.description)}</td><td>${escapeHTML(t.category)} ${t.category==="Review"||t.categorySource==="manual"?`<button class="edit-link" data-edit="${escapeHTML(t.id)}">Edit</button>`:""}</td><td class="numeric ${t.amountCents<0?"amount-expense":"amount-income"}">${money(t.amountCents)}</td><td>${t.category==="Review"?'<span class="pill warning">Review</span>':t.categorySource==="manual"?'<span class="pill">Corrected</span>':'<span class="pill">Categorized</span>'}</td></tr>`).join(""):'<tr><td colspan="5" class="empty-cell">No matching transactions found.</td></tr>';
  $("#transaction-count").textContent=`${rows.length} transaction${rows.length===1?"":"s"}`;
  const all=await txService.all(), categories=[...new Set(all.map(t=>t.category))].sort();
  $("#filter-category").innerHTML='<option value="">All categories</option>'+categories.map(c=>`<option ${filters.category===c?"selected":""} value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
}
async function renderBudgets(){
  const rows=await txService.all(), budgets=await budgetService.summaries(rows,todayMonth());
  $("#budget-list").innerHTML=budgets.length?budgets.map(b=>{const pct=Math.min(100,b.spentCents/b.limitCents*100),over=b.spentCents>b.limitCents;return `<article class="budget-card"><header><strong>${escapeHTML(b.category)}</strong><span class="pill ${over?"danger":""}">${over?"Over budget":"On track"}</span></header><div class="progress"><div class="progress-fill ${over?"over":""}" style="width:${pct}%"></div></div><div class="budget-numbers"><span>${money(b.spentCents)} spent</span><span>${money(b.limitCents)} limit</span></div><div class="budget-numbers"><strong>${over?money(b.spentCents-b.limitCents)+" over":money(b.remainingCents)+" remaining"}</strong><button class="edit-link" data-delete-budget="${escapeHTML(b.id)}">Remove</button></div></article>`;}).join(""):'<article class="panel empty">No budgets yet. Add a category limit above.</article>';
}
function completedMonths(rows){
  const now=new Date(); now.setDate(1); now.setHours(12,0,0,0);
  const months=new Set(rows.map(t=>monthKey(t.date)).filter(m=>m<todayMonth()));
  for(let i=0;i<24;i++){const d=new Date(now);d.setMonth(now.getMonth()-i-1);months.add(monthKey(d.toISOString().slice(0,10)));}
  return [...months].sort().reverse();
}
async function renderReports(){
  const rows=await txService.all(), months=completedMonths(rows), select=$("#report-month"), previous=select.value;
  select.innerHTML=months.length?months.map(m=>`<option value="${m}">${monthLabel(m)}</option>`).join(""):'<option value="">No completed months</option>';
  if(months.includes(previous))select.value=previous;
  await renderMonthlyReport();
}
async function renderMonthlyReport(){
  const month=$("#report-month").value, rows=await txService.all(), selected=rows.filter(t=>monthKey(t.date)===month);
  if(!month||!selected.length){$("#monthly-report").innerHTML='<p class="empty">No recorded transactions for this completed month. This is an empty record, not confirmation of zero spending.</p>';return;}
  const expenses=selected.filter(t=>t.amountCents<0),income=selected.filter(t=>t.amountCents>0),spend=expenses.reduce((s,t)=>s+Math.abs(t.amountCents),0),earn=income.reduce((s,t)=>s+t.amountCents,0),totals=categoryTotals(selected),insights=analysis.insights(rows,month),recurring=await analysis.recurring(rows);
  $("#monthly-report").innerHTML=`<div class="report-summary"><div><small>Total spending</small><strong>${money(spend)}</strong></div><div><small>Total income</small><strong>${money(earn)}</strong></div><div><small>Net cash flow</small><strong>${money(earn-spend)}</strong></div></div>
  <div class="report-section"><h3>Spending by category</h3><div id="report-category-bars" class="category-bars"></div></div>
  <div class="report-section"><h3>Recurring payments observed</h3>${recurring.filter(r=>r.items.some(t=>monthKey(t.date)===month)).length?recurring.filter(r=>r.items.some(t=>monthKey(t.date)===month)).map(r=>`<div class="stack-item"><div><strong>${escapeHTML(r.description)}</strong><small>${r.frequency} · ${r.items.length} observed payments</small></div><strong>${money(r.amountCents)}</strong></div>`).join(""):'<p class="muted">No recurring subscriptions identified yet. At least three similarly described payments are needed.</p>'}</div>
  <div class="report-section"><h3>Monthly insights</h3>${insights.length>=3?insights.slice(0,6).map(i=>`<div class="stack-item"><div><strong>${escapeHTML(i.title)}</strong><small>${escapeHTML(i.body)}</small></div></div>`).join(""):`<p class="muted">${insights.length?insights.map(i=>escapeHTML(i.body)).join(" "):"Insufficient history to generate reliable insights."} ${insights.length<3?"Three reliable insights cannot be supported by the available data yet.":""}</p>`}</div>
  <div class="report-section"><h3>Transaction summary (${selected.length})</h3><div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="numeric">Amount</th></tr></thead><tbody>${selected.sort((a,b)=>a.date.localeCompare(b.date)).map(t=>`<tr><td>${escapeHTML(t.date)}</td><td>${escapeHTML(t.description)}</td><td>${escapeHTML(t.category)}</td><td class="numeric">${money(t.amountCents)}</td></tr>`).join("")}</tbody></table></div></div>`;
  renderBarChart($("#report-category-bars"),totals);
}
async function runForecast(){
  const rows=await txService.all(), result=forecastService.forecast(rows), target=$("#forecast-output");
  if(!result.available){target.innerHTML=`<p class="empty">${escapeHTML(result.reason)} Import at least ${result.monthsNeeded} more distinct month(s) with expenses. No unsupported estimate has been generated.</p>`;return;}
  target.innerHTML=`<p class="muted">${escapeHTML(result.method)} Months used: ${result.monthsUsed.map(monthLabel).join(", ")}. This is a baseline estimate, not a prediction or guarantee.</p><div class="table-wrap forecast-table"><table><thead><tr><th>Month</th>${result.categories.map(c=>`<th class="numeric">${escapeHTML(c)}</th>`).join("")}<th class="numeric">Total</th></tr></thead><tbody>${result.projections.map(p=>`<tr><td>${monthLabel(p.month)}</td>${result.categories.map(c=>`<td class="numeric">${money(p.totals[c]||0)}</td>`).join("")}<td class="numeric"><strong>${money(p.total)}</strong></td></tr>`).join("")}</tbody></table></div>`;
}
async function renderPlanning(){
  const obligations=await obligationService.all();
  $("#obligation-list").innerHTML=obligations.length?obligations.map(o=>`<div class="stack-item"><div><strong>${escapeHTML(o.description)}</strong><small>${escapeHTML(o.type)} · due ${escapeHTML(o.dueDate)}</small></div><div><strong>${money(o.amountCents)}</strong><button class="edit-link danger-text" data-delete-obligation="${escapeHTML(o.id)}">Remove</button></div></div>`).join(""):'<p class="empty">No obligations recorded.</p>';
  const rows=await txService.all(),inc=rows.filter(t=>t.amountCents>0).reduce((s,t)=>s+t.amountCents,0),exp=rows.filter(t=>t.amountCents<0).reduce((s,t)=>s+Math.abs(t.amountCents),0);
  $("#financial-overview").innerHTML=[["Recorded income",money(inc)],["Recorded expenses",money(exp)],["Net difference",money(inc-exp)]].map(([a,b])=>`<article class="stat-card"><span>${a}</span><strong>${b}</strong></article>`).join("");
}
function download(name,content,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);}
function csvEscape(v){const s=String(v??"");return /[",\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;}
async function exportCSV(){
  const rows=await txService.all(),header=["date","description","amount","category","categorySource"];
  const lines=[header.join(","),...rows.map(t=>[t.date,t.description,(t.amountCents/100).toFixed(2),t.category,t.categorySource].map(csvEscape).join(","))];
  download("transactions-export.csv",lines.join("\r\n"),"text/csv;charset=utf-8");
}
async function exportJSON(filename="finance-backup.json"){const data=await storage.snapshot();download(filename,JSON.stringify(data,null,2),"application/json");}
async function restoreBackup(file){
  const parsed=JSON.parse(await file.text());
  if(!parsed||parsed.schemaVersion!==1||!Array.isArray(parsed.transactions)||!Array.isArray(parsed.budgets)||!Array.isArray(parsed.obligations)||!Array.isArray(parsed.settings))throw new Error("Unsupported backup structure or schema version.");
  for(const t of parsed.transactions){if(!t.id||!/^\d{4}-\d{2}-\d{2}$/.test(t.date)||!t.description||!Number.isInteger(t.amountCents)||!CATEGORIES.includes(t.category))throw new Error("Backup contains an invalid transaction. Nothing was restored.");}
  for(const b of parsed.budgets){if(!b.id||!CATEGORIES.includes(b.category)||!Number.isInteger(b.limitCents)||b.limitCents<=0)throw new Error("Backup contains an invalid budget. Nothing was restored.");}
  for(const o of parsed.obligations){if(!o.id||!o.description||!Number.isInteger(o.amountCents)||o.amountCents<=0||!o.dueDate)throw new Error("Backup contains an invalid obligation. Nothing was restored.");}
  const existing=await txService.all(),fingerprints=new Set(existing.map(t=>t.fingerprint));
  const newTx=parsed.transactions.filter(t=>!fingerprints.has(t.fingerprint||`${t.date}|${t.amountCents}|${t.description.toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,80)}`));
  await storage.putMany("transactions",newTx);
  await storage.putMany("budgets",parsed.budgets);
  await storage.putMany("obligations",parsed.obligations);
  await storage.putMany("settings",parsed.settings);
  return {transactions:newTx.length,skipped:parsed.transactions.length-newTx.length,budgets:parsed.budgets.length,obligations:parsed.obligations.length};
}
async function renderStorageStatus(){try{const rows=await txService.all();$("#storage-status").textContent=`Local database is available. ${rows.length} transaction records are stored in this browser.`;}catch(e){$("#storage-status").textContent=`Storage error: ${e.message}`;}}
function bindEvents(){
  $("#import-form").addEventListener("submit",async e=>{e.preventDefault();const file=$("#csv-file").files[0];if(!file)return;try{if(file.size>15*1024*1024)throw new Error("CSV files must be 15 MB or smaller.");const text=await file.text(),parsed=parseTransactionRows(text),result=await txService.importParsed(parsed);$("#import-result").innerHTML=`<p class="hint"><strong>${result.imported}</strong> imported · <strong>${result.duplicates}</strong> duplicates skipped · <strong>${result.invalid}</strong> invalid rows skipped.</p>${result.errors.slice(0,5).map(x=>`<p class="hint">Row ${x.line}: ${escapeHTML(x.message)}</p>`).join("")}`;toast(`Imported ${result.imported} transaction(s).`);$("#csv-file").value="";await renderTransactions();await renderDashboard();}catch(err){$("#import-result").textContent=err.message;toast(err.message);}});
  ["#filter-from","#filter-to","#filter-min","#filter-max","#filter-category","#filter-search"].forEach(sel=>$(sel).addEventListener("input",renderTransactions));
  $("#clear-filters").addEventListener("click",()=>{["#filter-from","#filter-to","#filter-min","#filter-max","#filter-search"].forEach(s=>$(s).value="");$("#filter-category").value="";renderTransactions();});
  $("#transaction-rows").addEventListener("click",async e=>{const btn=e.target.closest("[data-edit]");if(!btn)return;const t=await storage.get("transactions",btn.dataset.edit);if(!t)return;currentEditId=t.id;$("#edit-description").textContent=`${t.date} · ${t.description} · ${money(t.amountCents)}`;$("#edit-category").value=t.category==="Review"?"Other":t.category;$("#edit-dialog").showModal();});
  $("#save-category").addEventListener("click",async e=>{e.preventDefault();try{await txService.updateCategory(currentEditId,$("#edit-category").value);$("#edit-dialog").close();await refreshAll();toast("Category updated.");}catch(err){toast(err.message);}});
  $("#budget-form").addEventListener("submit",async e=>{e.preventDefault();try{await budgetService.save($("#budget-category").value,toCents($("#budget-amount").value));$("#budget-amount").value="";await renderBudgets();await renderDashboard();toast("Budget saved.");}catch(err){toast(err.message);}});
  $("#budget-list").addEventListener("click",async e=>{const b=e.target.closest("[data-delete-budget]");if(b&&confirm(`Remove the ${b.dataset.deleteBudget} budget?`)){await storage.delete("budgets",b.dataset.deleteBudget);await renderBudgets();await renderDashboard();}});
  $("#report-month").addEventListener("change",renderMonthlyReport);$("#run-forecast").addEventListener("click",runForecast);
  $("#obligation-form").addEventListener("submit",async e=>{e.preventDefault();try{await obligationService.add({type:$("#obligation-type").value,description:$("#obligation-description").value.trim(),amountCents:toCents($("#obligation-amount").value),dueDate:$("#obligation-date").value});e.target.reset();await renderPlanning();await renderDashboard();toast("Obligation saved.");}catch(err){toast(err.message);}});
  $("#obligation-list").addEventListener("click",async e=>{const b=e.target.closest("[data-delete-obligation]");if(b&&confirm("Remove this obligation?")){await storage.delete("obligations",b.dataset.deleteObligation);await renderPlanning();await renderDashboard();}});
  $("#retirement-form").addEventListener("submit",e=>{e.preventDefault();try{const result=retirementService.calculate({balanceCents:toCents($("#ret-balance").value),contributionCents:toCents($("#ret-contribution").value),years:Number($("#ret-years").value),growthPct:Number($("#ret-growth").value),inflationPct:Number($("#ret-inflation").value)});$("#retirement-output").innerHTML=`<div class="report-summary"><div><small>Projected balance</small><strong>${money(result.finalCents)}</strong></div><div><small>In today's dollars</small><strong>${money(result.rows.at(-1).todayValueCents)}</strong></div><div><small>Projection period</small><strong>${result.assumptions.years} years</strong></div></div><p class="hint">Assumptions: ${result.assumptions.growthPct}% annual nominal growth, ${result.assumptions.inflationPct}% annual inflation, and ${money(result.assumptions.monthlyContributionCents)} contributed monthly at month-end. Contributions are assumed constant. Taxes, fees, volatility, and contribution changes are not modeled.</p><div class="table-wrap"><table><thead><tr><th>Year</th><th class="numeric">Projected balance</th><th class="numeric">Today's dollars</th></tr></thead><tbody>${result.rows.map(r=>`<tr><td>${r.year}</td><td class="numeric">${money(r.balanceCents)}</td><td class="numeric">${money(r.todayValueCents)}</td></tr>`).join("")}</tbody></table></div>`;}catch(err){toast(err.message);}});
  $("#export-csv").addEventListener("click",exportCSV);$("#export-json").addEventListener("click",()=>exportJSON("finance-data-export.json"));$("#backup-json").addEventListener("click",()=>exportJSON());
  $("#restore-form").addEventListener("submit",async e=>{e.preventDefault();try{const result=await restoreBackup($("#backup-file").files[0]);$("#restore-result").textContent=`Restored ${result.transactions} new transactions (${result.skipped} duplicates skipped), ${result.budgets} budgets, and ${result.obligations} obligations.`;await refreshAll();toast("Backup restored.");}catch(err){$("#restore-result").textContent=`Restore failed: ${err.message}`;toast("Backup restore failed.");}});
  $("#delete-all").addEventListener("click",async()=>{if(confirm("Permanently delete all financial records stored by this application in this browser? Export a backup first if you may need these records.")){await storage.clearAll();await refreshAll();toast("All local financial data deleted.");}});
}
async function refreshAll(){await renderDashboard();await renderTransactions();await renderBudgets();await renderReports();await renderPlanning();await renderStorageStatus();}
async function init(){
  populateCategories();bindEvents();
  try{await storage.open();await refreshAll();}catch(e){document.querySelector("main").insertAdjacentHTML("afterbegin",`<div class="panel danger-text">Local storage could not be initialized: ${escapeHTML(e.message)}. Your financial data cannot be saved.</div>`);}
}
init();
