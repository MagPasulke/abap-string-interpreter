"! Only place that uses CTS objects. The CTS types are addressed dynamically, because they do not
"! exist off-stack, where the unit tests of the recorder run as well.
CLASS zasis_cl_cts_api DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    INTERFACES zasis_if_cts_api.

  PROTECTED SECTION.
  PRIVATE SECTION.

    CONSTANTS success TYPE c LENGTH 1 VALUE 'S'.
ENDCLASS.



CLASS zasis_cl_cts_api IMPLEMENTATION.

  METHOD zasis_if_cts_api~insert_objects.

    DATA cts_entries  TYPE REF TO data.
    DATA cts_messages TYPE REF TO data.
    DATA cts_request  TYPE REF TO data.
    DATA cts_result   TYPE c LENGTH 1.

    ASSERT transport_request IS NOT INITIAL.

    CREATE DATA cts_entries TYPE ('CTS_RECORDING_ENTRIES').
    CREATE DATA cts_messages TYPE ('CTS_MESSAGES').
    CREATE DATA cts_request TYPE ('CTS_REQUEST').

    ASSIGN cts_entries->* TO FIELD-SYMBOL(<cts_entries>).
    ASSIGN cts_messages->* TO FIELD-SYMBOL(<cts_messages>).
    ASSIGN cts_request->* TO FIELD-SYMBOL(<cts_request>).

    MOVE-CORRESPONDING entries TO <cts_entries> EXPANDING NESTED TABLES.

    " Unlike TR_OBJECTS_CHECK and TR_OBJECTS_INSERT, this API never shows a dialog
    CALL FUNCTION 'CTS_WBO_API_INSERT_OBJECTS'
      EXPORTING
        recording_entries = <cts_entries>
        trkorr            = transport_request
      IMPORTING
        result            = cts_result
        messages          = <cts_messages>
        request           = <cts_request>.

    MOVE-CORRESPONDING <cts_messages> TO result-messages EXPANDING NESTED TABLES.

    ASSIGN COMPONENT 'REQ_HEADER-TRKORR' OF STRUCTURE <cts_request> TO FIELD-SYMBOL(<request>).
    ASSERT sy-subrc = 0.

    result-request = <request>.
    result-successful = xsdbool( cts_result = success ).

  ENDMETHOD.

ENDCLASS.
