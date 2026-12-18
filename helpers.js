// Copyright 2025 Tom Barron All Rights Reserved.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.


// Betterlog logs to spreadsheet
// See: https://github.com/peterherrmann/BetterLog for code and setup instructions
function setupLogger() {
    // Log to the "Log" tab of the spreadsheet this script is attached to.
    Logger = BetterLog.useSpreadsheet(SpreadsheetApp.getActiveSpreadsheet().getId());

    // Choose one log level. Use "FINEST" for development or debugging.
    BetterLog.setLevel("INFO");
    // BetterLog.setLevel("FINEST");

    return Logger;
}


function getRowDataMap(sheet, calendar, row, header, rowData) {
  const mappedRow = new Map();
  mappedRow.set("sheet", sheet);
  mappedRow.set("calendar", calendar);
  mappedRow.set("row", idx2SSRow(row));  // spreadsheet row for these data
  mappedRow.set("idColumn", idx2SSColumn(header.indexOf("Event ID"))); //spreadsheet column for Event ID
  mappedRow.set("id", rowData[header.indexOf("Event ID")]);
  mappedRow.set("status", rowData[header.indexOf("Status")]);
  mappedRow.set("when", rowData[header.indexOf("Date")]);
  mappedRow.set("payee", textOrUnknown(rowData[header.indexOf("Payee")]));
  mappedRow.set("account", textOrUnknown(rowData[header.indexOf("Account")]));
  const amnt = rowData[header.indexOf("Amount")];
  // Format numbers (including 0) as dollars; show any other text as typed.
  mappedRow.set("amount", typeof amnt === "number" ? USDollar.format(amnt) : textOrUnknown(amnt));
  return mappedRow;
}


// Cell value as a string (so a numeric payee matches the event title), or "[ ? ]" if blank.
function textOrUnknown(value) {
  if (value === undefined || value === null || value === "") {
    return "[ ? ]";
  }
  return String(value);
}


// True for a real date cell; false for text that only looks like a date.
function isValidDate(value) {
  return Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime());
}


function idx2SSRow(i) {
  return i + 2;
}


function idx2SSColumn(i) {
  return i + 1;
}


function formatDate(inDate) {
  return inDate.toLocaleDateString('en-us', { weekday: "long", year: "numeric", month: "short", day: "numeric" });
}


// formats number to US dollar
const USDollar = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});


function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Sync to Calendar')
    .addItem('Schedule bills', 'scheduleBills')
    .addToUi();
}

