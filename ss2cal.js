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

function scheduleBills() {

  Logger = setupLogger();

  /**
   *  Open the Spreadsheet and the Calendar
   */
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  // Bill events are always read from the first tabbed sheet, whichever tab is selected.
  const sheet = spreadsheet.getSheets()[0];
  // The Calendar ID is stored at the top left of the 'Calendar ID' sheet.
  const calendarId = String(spreadsheet.getRange('Calendar ID!A1').getValue()).trim();
  if (!calendarId) {
    fail(`No calendar ID found. Paste your calendar's ID into cell A1 of the 'Calendar ID' sheet.`);
  }
  // getCalendarById (unlike getOwnedCalendarById) also finds calendars shared with the user,
  // as long as the user has added the calendar to their own Google Calendar list.
  const calendar = CalendarApp.getCalendarById(calendarId);
  if (!calendar) {
    fail(`Cannot open calendar "${calendarId}". Check the ID in the 'Calendar ID' sheet, that the calendar is shared with you with permission to make changes to events, and that you have added it to your own Google Calendar list.`);
  }

  /**
    *  Pull bill event data from the Spreadsheet.
    */
  const [header, ...data] = sheet.getDataRange().getValues();
  Logger.finer(`Sheet headers are: ${JSON.stringify(header)}`);
  Logger.finest(`Sheet data: ${JSON.stringify(data)}`);
  checkRequiredColumns(header);

  data.forEach((rowData, i) => {
    const mappedRow = getRowDataMap(sheet, calendar, i, header, rowData);
    if (mappedRow.get("status") === 'DELETE') {
      clearCalendarEvent(mappedRow);
    } else if (mappedRow.get("id")) {
      refreshCalendarEvent(mappedRow);
    } else {
      createCalendarEvent(mappedRow);
    }
  })
}


// Stop before touching the calendar if a column the Apps Script needs is missing.
function checkRequiredColumns(header) {
  const required = ["Event ID", "Status", "Date", "Payee"];
  const missing = required.filter(name => !header.includes(name));
  if (missing.length > 0) {
    fail(`The first sheet is missing required column(s): ${missing.join(", ")}. Column names must match the names used in the Apps Script.`);
  }
}


function fail(message) {
  Logger.severe(message);
  throw new Error(message);
}


function clearCalendarEvent(mappedRow) {
  const calendar = mappedRow.get("calendar");
  const sheet  = mappedRow.get("sheet");
  const row = mappedRow.get("row");

  const id = mappedRow.get("id");
  if (!id) {
    // Normal after the event has been deleted on an earlier run.
    Logger.finer(`Spreadsheet row ${row} has DELETE status and no calendar event id; nothing to delete.`);
    return;
  }

  const event = calendar.getEventById(id);
  if (!event) {
    Logger.warning(`Calendar event ${id} for spreadsheet row ${row} was not found, so it may already have been deleted. Clearing its event id.`);
  } else {
    try {
      event.deleteEvent();
    } catch (error) {
      Logger.warning(`Could not delete event ${id} for spreadsheet row ${row}.  Error: ${error.message}`);
      return;
    }
    Logger.info(`Deleted event ${id} from the calendar.`);
  }

  const idColumn = mappedRow.get("idColumn");
  const idCell = sheet.getRange(row, idColumn, 1, 1);
  idCell.clearContent();
  Logger.finer(`Cleared id event ${id} in spreadsheet row ${row}.`);
}


function createCalendarEvent(mappedRow) {

  const sheet = mappedRow.get("sheet");
  const calendar = mappedRow.get("calendar");
  const row = mappedRow.get("row");
  const idColumn = mappedRow.get("idColumn");
  const when = mappedRow.get("when");
  if (!when) {
    Logger.warning(`Missing due date in spreadsheet row ${row}, cannot create calendar event.`);
    return;
  }
  if (!isValidDate(when)) {
    Logger.warning(`Date "${when}" in spreadsheet row ${row} is not a date, cannot create calendar event.`);
    return;
  }

  const payee = mappedRow.get("payee");
  const description = buildDescription(mappedRow);

  const event = calendar.createAllDayEvent(payee, when, { description: description });
  const eventID = event.getId();
  Logger.info(`Created calendar event spreadsheet for row ${row} with event id ${eventID}.`);

  const idCell = sheet.getRange(row, idColumn, 1, 1);
  idCell.setValue(eventID);
  Logger.finer(`Stored id event ${eventID} in spreadsheet row ${row}.`);
}


function refreshCalendarEvent(mappedRow) {

  const calendar = mappedRow.get("calendar");
  const row = mappedRow.get("row");
  const id = mappedRow.get('id');
  const calendarEvent = calendar.getEventById(id);
  if (!calendarEvent) {
    Logger.warning(`Cannot find calendar event ${id} for spreadsheet row ${row}, cannot update it. To create a new event for this row, clear its Event ID cell.`);
    return;
  }

  const newWhen = mappedRow.get("when");
  if (!newWhen) {
    Logger.warning(`Missing date in spreadsheet row ${row}, cannot update calendar event ${id}.`);
    return;
  }
  if (!isValidDate(newWhen)) {
    Logger.warning(`Date "${newWhen}" in spreadsheet row ${row} is not a date, cannot update calendar event ${id}.`);
    return;
  }
  const oldWhen = calendarEvent.getAllDayStartDate();
  if (newWhen.toDateString() !== oldWhen.toDateString()) {
    calendarEvent.setAllDayDate(newWhen);
    Logger.info(`Updated calendar event for spreadsheet row ${row} with new all day date: "${formatDate(newWhen)}".`);
  }

  const newTitle = mappedRow.get("payee");
  const oldTitle = calendarEvent.getTitle();
  if (newTitle !== oldTitle) {
    calendarEvent.setTitle(newTitle);
    Logger.info(`Updated calendar event for spreadsheet row ${row} with new title: "${newTitle}".`);
  }

  const newDescription = buildDescription(mappedRow);
  const oldDescription = calendarEvent.getDescription();
  if (newDescription !== oldDescription) {
    calendarEvent.setDescription(newDescription);
    Logger.info(`Updated calendar event for spreadsheet row ${row} with new description: "${newDescription}".`);
  }
}


function buildDescription(mappedRow) {

  const status =  mappedRow.get('status');
  const payee = mappedRow.get('payee');
  const amount = mappedRow.get('amount');
  const account = mappedRow.get('account');
  const when = mappedRow.get('when');

  let description;
  switch (status) {
    case 'Pending':
      description = `Pay ${amount} to ${payee} from ${account} by ${formatDate(when)}.`;
      break;
    case 'Scheduled':
      description = `Scheduled ${amount} payment to ${payee} from ${account} on ${formatDate(when)}.`;
      break;
    case 'Auto Pay':
      description = `Auto Pay ${amount} payment to ${payee} from ${account} on ${formatDate(when)}.`;
      break;
    case 'Paid':
      description = `Paid ${amount} payment to ${payee} from ${account} on ${formatDate(when)}.`;
      break;
    default:
      if (status) {
        Logger.warning(`Unrecognized status "${status}" in spreadsheet row ${mappedRow.get('row')}.`);
      } else {
        Logger.finer(`No status in spreadsheet row ${mappedRow.get('row')}.`);
      }
      description = `${amount} payment to ${payee} from ${account} on ${formatDate(when)}. Status: ${status || "[ ? ]"}.`;
  }

  Logger.finer(`Built description: "${description}".`);
  return description;
}
