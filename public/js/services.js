import {storage} from "./storage.js";
import {CATEGORIES,id,fingerprint,monthKey,monthLabel,categoryTotals,money} from "./domain.js";

export class TransactionService {
  async all(){return (await storage.all("transactions")).sort((a,b)=>b.date.localeCompare(a.date)||a.description.localeCompare(b.description));}
  async importParsed(parsed){
    const existing=await this.all(), seen=new Set(existing.map(t=>t.fingerprint||fingerprint(t)));
    const accepted=[], duplicates=[];
    for(const t of parsed.valid){const fp=t.fingerprint||fingerprint(t);if(seen.has(fp)){duplicates.push(t);continue;}seen.add(fp);accepted.push(t);}
    await storage.putMany("transactions",accepted);
    return {imported:accepted.length,duplicates:duplicates.length,invalid:parsed.errors.length,errors:parsed.errors,total:parsed.totalRows};
  }
  async updateCategory(transactionId,category){
    if(!CATEGORIES.includes(category)) throw new Error("Select an available category.");
    const t=await storage.get("transactions",transactionId);if(!t)throw new Error("Transaction not found.");
    t.category=category;t.categorySource="manual";t.updatedAt=new Date().toISOString();await storage.put("transactions",t);return t;
  }
  async filtered(filters){
    let rows=await this.all();
    if(filters.from)rows=rows.filter(t=>t.date>=filters.from);
    if(filters.to)rows=rows.filter(t=>t.date<=filters.to);
    if(filters.min!==null)rows=rows.filter(t=>t.amountCents>=filters.min);
    if(filters.max!==null)rows=rows.filter(t=>t.amountCents<=filters.max);
    if(filters.category)rows=rows.filter(t=>t.category===filters.category);
    if(filters.search)rows=rows.filter(t=>t.description.toLowerCase().includes(filters.search));
    return rows;
  }
}
export class BudgetService {
  async all(){return storage.all("budgets");}
  async save(category,limitCents){
    if(!CATEGORIES.includes(category)||!Number.isInteger(limitCents)||limitCents<=0)throw new Error("Choose a category and a positive monthly limit.");
    const record={id:category,category,limitCents,updatedAt:new Date().toISOString()};await storage.put("budgets",record);return record;
  }
  async summaries(transactions,month){
    const budgets=await this.all(),totals=categoryTotals(transactions,month);
    return budgets.map(b=>({ ...b,spentCents:totals[b.category]||0,remainingCents:b.limitCents-(totals[b.category]||0)}));
  }
}
export class AnalysisService {
  async recurring(transactions){
    const groups=new Map();
    transactions.filter(t=>t.amountCents<0).forEach(t=>{
      const key=t.description.toLowerCase().replace(/[0-9#]/g,"").replace(/\s+/g," ").trim();
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t);
    });
    return [...groups.entries()].map(([description,items])=>{
      items.sort((a,b)=>a.date.localeCompare(b.date));
      const gaps=[];for(let i=1;i<items.length;i++)gaps.push((new Date(items[i].date)-new Date(items[i-1].date))/86400000);
      const avg=gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:0;
      const frequency=avg>=25&&avg<=35?"Monthly":avg>=6&&avg<=8?"Weekly":avg>=12&&avg<=16?"Biweekly":avg>=85&&avg<=100?"Quarterly":"";
      return {description:items[0].description,items,frequency,amountCents:Math.round(items.reduce((s,t)=>s+Math.abs(t.amountCents),0)/items.length),avgGap:avg};
    }).filter(g=>g.items.length>=3&&g.frequency);
  }
  anomalies(transactions){
    const results=[],groups=new Map();
    transactions.filter(t=>t.amountCents<0).forEach(t=>{if(!groups.has(t.category))groups.set(t.category,[]);groups.get(t.category).push(t);});
    for(const [category,items] of groups){
      items.sort((a,b)=>a.date.localeCompare(b.date));
      for(let i=0;i<items.length;i++){
        const prior=items.slice(0,i);
        if(prior.length<3)continue;
        const average=prior.reduce((s,t)=>s+Math.abs(t.amountCents),0)/prior.length;
        const current=Math.abs(items[i].amountCents);
        if(current>average*1.5)results.push({transaction:items[i],category,averageCents:Math.round(average),amountCents:current});
      }
    }
    return results;
  }
  insights(transactions,month){
    const current=transactions.filter(t=>monthKey(t.date)===month), previousMonth=new Date(`${month}-01T12:00:00`);
    previousMonth.setMonth(previousMonth.getMonth()-1);
    const prevKey=monthKey(previousMonth.toISOString().slice(0,10));
    const previous=transactions.filter(t=>monthKey(t.date)===prevKey);
    const insights=[];
    const currentTotals=categoryTotals(current),previousTotals=categoryTotals(previous);
    for(const [cat,value] of Object.entries(currentTotals)){
      const old=previousTotals[cat]||0;
      if(old>0&&value>old*1.15)insights.push({title:`${cat} spending increased`,body:`You spent ${money(value-old)} more on ${cat.toLowerCase()} than in ${monthLabel(prevKey)} (${Math.round((value-old)/old*100)}% increase).`});
      else if(old>0&&value<old*.85)insights.push({title:`${cat} spending decreased`,body:`You spent ${money(old-value)} less on ${cat.toLowerCase()} than in ${monthLabel(prevKey)}.`});
    }
    const recurring=awaitlessRecurring(transactions);
    recurring.forEach(r=>{if(r.items.some(t=>monthKey(t.date)===month))insights.push({title:"Recurring payment detected",body:`${r.description} appears about ${r.frequency.toLowerCase()}, averaging ${money(r.amountCents)} per payment.`});});
    const total=current.filter(t=>t.amountCents<0).reduce((s,t)=>s+Math.abs(t.amountCents),0);
    const largest=current.filter(t=>t.amountCents<0).sort((a,b)=>a.amountCents-b.amountCents)[0];
    if(largest)insights.push({title:"Largest expense this month",body:`${largest.description} was your largest recorded expense at ${money(Math.abs(largest.amountCents))}.`});
    const topCategory=Object.entries(currentTotals).sort((a,b)=>b[1]-a[1])[0];
    if(topCategory&&total>0)insights.push({title:"Largest spending category",body:`${topCategory[0]} accounted for ${Math.round(topCategory[1]/total*100)}% of your recorded expenses (${money(topCategory[1])}).`});
    if(current.length>=5&&total>0)insights.push({title:"Monthly spending snapshot",body:`You recorded ${current.filter(t=>t.amountCents<0).length} expense transactions totaling ${money(total)}.`});
    return insights.slice(0,6);
  }
}
function awaitlessRecurring(transactions){
  const groups=new Map();
  transactions.filter(t=>t.amountCents<0).forEach(t=>{const key=t.description.toLowerCase().replace(/[0-9#]/g,"").replace(/\s+/g," ").trim();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(t);});
  return [...groups.values()].map(items=>{items.sort((a,b)=>a.date.localeCompare(b.date));const gaps=[];for(let i=1;i<items.length;i++)gaps.push((new Date(items[i].date)-new Date(items[i-1].date))/86400000);const avg=gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:0;const frequency=avg>=25&&avg<=35?"Monthly":avg>=6&&avg<=8?"Weekly":avg>=12&&avg<=16?"Biweekly":avg>=85&&avg<=100?"Quarterly":"";return {items,frequency,description:items[0].description,amountCents:Math.round(items.reduce((s,t)=>s+Math.abs(t.amountCents),0)/items.length)};}).filter(g=>g.items.length>=3&&g.frequency);
}
export class ForecastService {
  forecast(transactions){
    const months=[...new Set(transactions.filter(t=>t.amountCents<0).map(t=>monthKey(t.date)))].sort();
    if(months.length<3)return {available:false,reason:"At least three distinct months containing expenses are required.",monthsNeeded:3-months.length};
    const latest=months.slice(-6), totals=latest.map(m=>categoryTotals(transactions,m));
    const cats=[...new Set(totals.flatMap(x=>Object.keys(x)))];
    const averages={};cats.forEach(c=>averages[c]=Math.round(totals.reduce((s,t)=>s+(t[c]||0),0)/latest.length));
    const start=new Date(`${months[months.length-1]}-01T12:00:00`);start.setMonth(start.getMonth()+1);
    const projections=[];
    for(let i=0;i<12;i++){const d=new Date(start);d.setMonth(start.getMonth()+i);const key=monthKey(d.toISOString().slice(0,10));projections.push({month:key,totals:{...averages},total:Object.values(averages).reduce((a,b)=>a+b,0)});}
    return {available:true,method:"Simple average of category spending across the most recent six available expense months (or all available months if fewer than six).",monthsUsed:latest,projections,categories:cats};
  }
}
export class RetirementService {
  calculate(input){
    const {balanceCents,contributionCents,years,growthPct,inflationPct}=input;
    if(!Number.isFinite(balanceCents)||!Number.isFinite(contributionCents)||balanceCents<0||contributionCents<0||!Number.isInteger(years)||years<1||years>60||growthPct<=-100||inflationPct<=-100)throw new Error("Enter valid non-negative balances/contributions and a projection period from 1 to 60 years.");
    const monthlyRate=Math.pow(1+growthPct/100,1/12)-1, rows=[];let balance=balanceCents;
    for(let year=1;year<=years;year++){for(let m=0;m<12;m++)balance=balance*(1+monthlyRate)+contributionCents;rows.push({year,balanceCents:Math.round(balance),todayValueCents:Math.round(balance/Math.pow(1+inflationPct/100,year))});}
    return {rows,assumptions:{growthPct,inflationPct,monthlyContributionCents:contributionCents,startingBalanceCents:balanceCents,years},finalCents:Math.round(balance)};
  }
}
export class ObligationService {
  async all(){return (await storage.all("obligations")).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));}
  async add(record){if(!record.description.trim()||!record.dueDate||!Number.isInteger(record.amountCents)||record.amountCents<=0)throw new Error("Enter a description, valid due date, and positive amount.");record.id=id();await storage.put("obligations",record);return record;}
}
