"! Access to the SAP transport system (CTS).
"! The types use the component names of the CTS types (see CTS_RECORDING_ENTRIES, CTS_MESSAGES),
"! so that they can be moved to and from them by name.
INTERFACE zasis_if_cts_api
  PUBLIC.

  TYPES:
    "! Object in a transport request, e.g. R3TR TABU with the name of the table
    BEGIN OF ty_object_key,
      pgmid    TYPE c LENGTH 4,
      object   TYPE c LENGTH 4,
      obj_name TYPE c LENGTH 120,
    END OF ty_object_key.

  TYPES:
    "! Table whose entries are recorded; tabkeys refers to an internal table with the line type of that table
    BEGIN OF ty_object_table,
      objname TYPE c LENGTH 30,
      tabkeys TYPE REF TO data,
    END OF ty_object_table.

  TYPES:
    "! Object together with the table entries to be recorded
    BEGIN OF ty_object_entry,
      object_key    TYPE ty_object_key,
      object_tables TYPE STANDARD TABLE OF ty_object_table WITH EMPTY KEY,
    END OF ty_object_entry.

  TYPES:
    "! Entry to be recorded
    BEGIN OF ty_recording_entry,
      object_entry TYPE ty_object_entry,
      author       TYPE c LENGTH 12,
    END OF ty_recording_entry.
  TYPES ty_recording_entries TYPE STANDARD TABLE OF ty_recording_entry WITH EMPTY KEY.

  TYPES:
    "! Variable of a CTS message
    BEGIN OF ty_variable,
      variable TYPE symsgv,
    END OF ty_variable.

  TYPES:
    "! Message issued by CTS
    BEGIN OF ty_message,
      severity  TYPE c LENGTH 1,
      arbgb     TYPE c LENGTH 20,
      msgnr     TYPE c LENGTH 3,
      variables TYPE STANDARD TABLE OF ty_variable WITH EMPTY KEY,
      text      TYPE c LENGTH 256,
    END OF ty_message.
  TYPES ty_messages TYPE STANDARD TABLE OF ty_message WITH EMPTY KEY.

  TYPES:
    "! Result of a recording; request is initial if CTS did not record anything
    BEGIN OF ty_result,
      successful TYPE abap_bool,
      request    TYPE trkorr,
      messages   TYPE ty_messages,
    END OF ty_result.

  "! Records table entries in an existing transport request. CTS checks request and entries
  "! first and records all entries or none. Commits or rolls back the database LUW.
  "! @parameter entries           | Entries to be recorded
  "! @parameter transport_request | Existing request or task; must not be initial, otherwise CTS creates a new request
  "! @parameter result            | Result reported by CTS
  METHODS insert_objects
    IMPORTING entries           TYPE ty_recording_entries
              transport_request TYPE trkorr
    RETURNING VALUE(result)     TYPE ty_result.

ENDINTERFACE.
