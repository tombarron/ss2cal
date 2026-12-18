# SS2Cal

This is an [Apps Script](https://developers.google.com/apps-script) for a Google Sheets worksheet that reflects events from a spreadsheet to a Google calendar.

A family or other financial unit can share the spreadsheet and the calendar in order to better coordinate paying and planning to pay bills.  They enter planned expenses in the spreadsheet, run their version of the Apps Script supplied here, and then can see the billing events on their shared calendar.

This is a one-way process, spreadsheet to calendar.  If you change the events directly in the calendar, they will not be reflected back into the spreadsheet.

## Spreadsheet Workbook

You need a Google [account](https://myaccount.google.com/).  We provide a [sample](https://docs.google.com/spreadsheets/d/1nKjA5P2QAsk2EuUOjVUG0KebP090dx6ItzAcRBsboVA/edit?usp=sharing) Google spreadsheet workbook.  Open it in a browser, and make a copy.

![File > Make a copy in the sample spreadsheet][img1]

Change the name of your copy to something appropriate.

![The Copy document dialog][img2]

Your workbook has three tabbed sheets, labelled _Bill Events_, _Calendar ID_, and _Log_.  The _Log_ sheet in the sample already holds entries from a sample run; you can delete those rows, or delete the whole tab and let the Apps Script create it again on its next run.

![The sample workbook with its tabbed sheets][img3]

### Bill Events Sheet

This tabbed sheet can be renamed without effect on the Apps Script but it must be the _first_ tabbed sheet.  The Apps Script always reads bill events from the first tabbed sheet, whichever tab is selected when you run it.

Columns can be arranged in any order but their names are used in the Apps Script.  If you rename a column used by the Apps Script, be sure the names in the spreadsheet and the Apps Script match.  If the _Event ID_, _Status_, _Date_, or _Payee_ column is missing, the Apps Script stops with an error before changing anything.

#### Event ID Column

Set up as a protected range, this column is for use only by the Apps Script.  It holds the Google Calendar event id for the calendar event corresponding to this row in the spreadsheet.  It is filled by the Apps Script when the calendar event is created, persists if the calendar event is modified by the Apps Script, and is removed if the event is deleted by the Apps Script.

The Apps Script writes to this column as whoever runs it.  If you protect the range, choose _Show a warning when editing this range_, or add every collaborator who runs the Apps Script as an editor of the range; otherwise their runs create calendar events but fail to record the event IDs.

If a calendar event is deleted directly in the calendar, the Apps Script can no longer find it and logs a warning on each run.  To create a new event for that row, clear its _Event ID_ cell.

#### Status Column

This column is set up as a dropdown of enumerated values.  For the most part, these values are known only to the _buildDescription_ function in the Apps Script, which produces the description that appears in the corresponding calendar event.

```javascript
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
    // blank or unrecognized status
    description = `${amount} payment to ${payee} from ${account} on ${formatDate(when)}. Status: ${status || "[ ? ]"}.`;
}
```

You can easily modify these values in the spreadsheet dropdown for your own use cases if you modify this function accordingly.  If a row's status is blank or is not one of these values, the Apps Script still creates the calendar event, with the generic description in the `default` case.  An unrecognized status is also logged as a warning.

A special value DELETE, on the other hand, is used when you want to remove the calendar event altogether for the corresponding spreadsheet row.

```javascript
if (mappedRow.get("status") === 'DELETE') {
  clearCalendarEvent(mappedRow);
}
```

When this status is encountered, the Apps Script removes the corresponding calendar event and blanks out the _Event ID_ in the relevant spreadsheet row.  If the event has already been deleted from the calendar, the Apps Script just blanks out the _Event ID_.  It does not itself delete the spreadsheet row but you may of course do that yourself; a DELETE row with no _Event ID_ is simply skipped on later runs.

#### Date Column

This is the date a bill is due, scheduled, or paid.  The Apps Script creates an all-day calendar event on this date and the date is used in the description stored for display with this calendar event.

The cell must hold a real date, not text that looks like one.  If the date is left blank or is not a date, no calendar event corresponding to the spreadsheet row is created, and a warning is logged for a date that isn't one.  If you blank out the date of a row that already has a calendar event, the Apps Script leaves that event unchanged and logs a warning; set the status to DELETE to remove it.

#### Payee Column

Who gets the payment.  This field is used in the calendar event description and also as the _Title_ of the calendar event.  In the example spreadsheet this field is free text but you could make it a dropdown of enumerated values if you want.

#### Account Column

Which account the payment is drawn from.  This field is used only in the calendar event description.  In the example spreadsheet it is an enumerated dropdown but you can change it to free text if you want.

#### Amount Column

How much money the payment is for.  This field is used only in the calendar event description, where numbers are always shown in US dollars.

#### Website Column

The Payee's website, handy for checking due dates, amounts, paid status, etc. It is not used by the Apps Script; you can delete this column if you don't find it useful.

#### Notes Column

Just for your own use, the Apps Script does not use this field and you can delete this column if you don't find it useful.

### Calendar ID Sheet

This tabbed sheet holds the unique identifier of your shared billing events calendar.

[Create](https://support.google.com/calendar/answer/37095?hl=en) a calendar for population from the _Bill Events_ sheet and [share](https://support.google.com/calendar/answer/37082) it with your collaborators.  Everyone who runs the Apps Script needs permission to change events in this calendar, so give your collaborators the _Make changes to events_ permission (or _Make changes and manage sharing_).  Each collaborator must also add the shared calendar to their own Google Calendar list, for example by clicking the link in the sharing email; otherwise the Apps Script can't open it for them.  Here is a publicly shared [sample calendar](https://calendar.google.com/calendar/u/0?cid=MmNjNGJhODk4MDQ3NDQxZjkzNjUyYmUyZDM4NWUxYzRmYzc5ZmY3YjkyYmMzOGY2NWExY2NiOGZlODUxYjAyZEBncm91cC5jYWxlbmRhci5nb29nbGUuY29t).

Open your calendar, navigate to Settings, then to _Integrate Calendar_.

![Calendar settings, Integrate calendar section][img4]

Copy the _Calendar ID_ and paste it into the top left cell (A1) of the tabbed sheet labelled _Calendar ID_.

![The calendar ID pasted into cell A1 of the Calendar ID sheet][img5]

Apps Script linkage to this calendar is via this cell in this tabbed sheet.

![The Apps Script code that reads the calendar ID from cell A1][img6]

### Log Sheet

The Apps Script logs informational and diagnostic messages, which are invisible from the spreadsheet itself.  We use [BetterLog](https://github.com/peterherrmann/BetterLog) to persist these to the workbook under a tab labelled _Log_.  If this tabbed sheet doesn't exist, it is created on the next run of the Apps Script, such as the [first run](#first-run-from-apps-script-editor) described below.  The Apps Script always logs to the spreadsheet it is attached to.

By default only messages at level INFO and above are logged.  You can change the logging level, or switch to default (or other) console logging, by modifying the _setupLogger()_ function in _helpers.gs_.  To get detailed trace messages for debugging, comment out the `INFO` line and uncomment the `FINEST` line:

![The setupLogger function][img7]

## Installation and Operation

### Apps Script installation

After creating and sharing a calendar and recording its ID in the _Calendar ID_ tabbed sheet as described [above](#calendar-id-sheet), select _Apps Script_ from the _Extensions_ menu in the spreadsheet.

![The Apps Script item in the Extensions menu][img8]

You will see a list of files on the left side.

![The list of files in the Apps Script editor][img9]

_ss2cal.gs_ starts with the entry point function _scheduleBills()_ and contains the other high level functions for the Apps Script.  _helpers.gs_ contains various helper functions, including _onOpen()_:

![The onOpen function][img10]

which adds a _Sync to Calendar_ menu, with a _Schedule bills_ item that runs the Apps Script, to the spreadsheet user interface.  Google runs _onOpen()_ automatically each time the spreadsheet is opened.

![The Sync to Calendar menu in the spreadsheet][img11]

These two files are kept under version control in this GitHub repository and the versions you get by copying the sample spreadsheet may be behind the latest on GitHub.  For this simple project you can just copy them from the repository on top of their counterparts in the Apps Script file editor.  (Note that the normal JavaScript _.js_ extension is replaced with _.gs_.)  Or you could use [clasp](https://developers.google.com/apps-script/guides/clasp) to upload these files from your local clone of the GitHub repository.

The repository also holds _appsscript.json_, the Apps Script project manifest.  It adds the [BetterLog](https://github.com/peterherrmann/BetterLog) library (version 27), which the Apps Script needs for logging, and sets the project's time zone to `America/New_York`.  A copy of the sample spreadsheet already has this library.  If you set up the Apps Script some other way, push _appsscript.json_ with clasp or add the BetterLog library under _Libraries_ in the Apps Script editor, and set the time zone in _Project Settings_ to your own.

Dates from the spreadsheet are interpreted in the spreadsheet's time zone, but the Apps Script creates and compares calendar events in the script's time zone.  Make sure the spreadsheet's time zone (_File_ > _Settings_), the script's time zone (_Project Settings_ in the Apps Script editor), and your calendar's time zone all match; otherwise events can land a day early or late.  If you use clasp, edit `timeZone` in _appsscript.json_ before you push it, because pushing it replaces the time zone set in _Project Settings_.

Dates in calendar event descriptions are written in US English (for example, _Monday, Jun 23, 2025_) and amounts in US dollars.  To change this, edit the _formatDate()_ function and the _USDollar_ formatter in _helpers.gs_.

### First run from Apps Script editor

From the Apps Script editor, with _ss2cal.gs_ selected from the list of files on the left and the _scheduleBills_ function selected from the dropdown menu at the top, click the _Run_ button.  If you want a different logging level, set it first as described [above](#log-sheet).

![Running scheduleBills from the Apps Script editor][img12]

For this first run only, you will be prompted to log in to Google to [authorize](https://developers.google.com/apps-script/guides/services/authorization) your script to access and modify your spreadsheet and calendar. After authorization, the script runs and the _Execution Log_ appears in the Apps Script editor window as well as in the _Log_ tabbed sheet in your workbook (created if it doesn't exist).

The _Event ID_ column in the _Bill Events_ tabbed sheet in your workbook is now populated with the calendar event IDs of newly created events.  You can inspect the corresponding Google calendar for these events and observe that they have been created on dates and with titles and descriptions matching the information provided in the corresponding spreadsheet row.

### Scheduling, updating, and deleting calendar events from the spreadsheet

Once you have authorized the Apps Script with this [first run](#first-run-from-apps-script-editor), you can run it directly from the spreadsheet with _Sync to Calendar_ > _Schedule bills_, without any need to open up the editor.  (The menu appears each time the spreadsheet is opened.)  Each collaborator who runs it is asked to authorize it the first time.  As mentioned, logs are recorded in their own tabbed sheet in the workbook.

## How to report bugs

Please open an [issue](https://github.com/tombarron/ss2cal/issues) on GitHub.

[img1]: ./img/copySample.png

[img2]: ./img/makeCopyDialogue.png

[img3]: ./img/sample.png

[img4]: ./img/integrateCalendar.png

[img5]: ./img/calendarID.png

[img6]: ./img/fetchCalendarID.png

[img7]: ./img/setupLogger.png

[img8]: ./img/selectAppscript.png

[img9]: ./img/appScriptFiles.png

[img10]: ./img/onOpen.png

[img11]: ./img/appScriptTrigger.png

[img12]: ./img/runFromAppScriptEditor.png
