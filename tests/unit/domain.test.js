import test from "node:test";
import assert from "node:assert/strict";
import {parseCSV,validDate,toCents,categoryFor,fingerprint} from "../../public/js/domain.js";

test("CSV parser supports quoted commas and escaped quotes",()=>{
  assert.deepEqual(parseCSV('date,description,amount\n2026-01-01,"Cafe, Inc.",-12.50\n2026-01-02,"A ""quoted"" name",4'),[
    ["date","description","amount"],["2026-01-01","Cafe, Inc.","-12.50"],["2026-01-02",'A "quoted" name',"4"]
  ]);
});
test("validDate rejects impossible calendar dates",()=>{assert.equal(validDate("2024-02-29"),true);assert.equal(validDate("2025-02-29"),false);});
test("toCents converts currency values without floating point storage",()=>{assert.equal(toCents("$1,234.56"),123456);assert.equal(toCents("-4.25"),-425);});
test("categorization assigns deterministic known categories",()=>{assert.equal(categoryFor("Monthly rent", -100000),"Housing");assert.equal(categoryFor("Netflix", -1599),"Subscriptions");assert.equal(categoryFor("Payroll", 200000),"Income");assert.equal(categoryFor("Mystery merchant", -500),"Review");});
test("fingerprint uses normalized description, date, and exact cents",()=>{assert.equal(fingerprint({date:"2026-01-01",amountCents:-1000,description:"Cafe #2"}),fingerprint({date:"2026-01-01",amountCents:-1000,description:"Cafe 2"}));});
