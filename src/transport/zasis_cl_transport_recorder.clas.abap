"! Records the database entries of a RuleSet in a transport request.
"! Only for use in a separate session (function module ZASIS_RECORD_RULESET), because CTS
"! commits or rolls back the database LUW.
CLASS zasis_cl_transport_recorder DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    "! Creates a recorder.
    "! @parameter cts_api      | Access to CTS; default is the real transport system
    "! @parameter auth_checker | Authorization checker; default is the real check
    METHODS constructor
      IMPORTING cts_api      TYPE REF TO zasis_if_cts_api      OPTIONAL
                auth_checker TYPE REF TO zasis_if_auth_checker OPTIONAL.

    "! Records the saved header and all saved items of a RuleSet.
    "! @parameter ruleset_uuid      | UUID of the RuleSet
    "! @parameter transport_request | Existing, modifiable transport request or task
    "! @parameter messages          | Result; contains at least one message of type E if nothing was recorded
    METHODS record
      IMPORTING ruleset_uuid      TYPE zasis_ruleset_uuid
                transport_request TYPE trkorr
      RETURNING VALUE(messages)   TYPE zasis_tt_transport_msg.

  PROTECTED SECTION.
  PRIVATE SECTION.

    CONSTANTS:
      BEGIN OF message_type,
        success TYPE bapiret2-type VALUE 'S',
        error   TYPE bapiret2-type VALUE 'E',
      END OF message_type.

    CONSTANTS:
      BEGIN OF message_number,
        no_authorization TYPE symsgno VALUE '010',
        not_saved        TYPE symsgno VALUE '035',
        request_missing  TYPE symsgno VALUE '036',
        ruleset_recorded TYPE symsgno VALUE '037',
        table_recorded   TYPE symsgno VALUE '038',
        nothing_recorded TYPE symsgno VALUE '039',
        not_added        TYPE symsgno VALUE '040',
      END OF message_number.

    TYPES:
      "! Entries of one database table of the RuleSet
      BEGIN OF ty_table_entries,
        table_name     TYPE tabname,
        keys           TYPE REF TO data,
        number_of_keys TYPE i,
      END OF ty_table_entries.
    TYPES ty_tables TYPE STANDARD TABLE OF ty_table_entries WITH EMPTY KEY.

    DATA cts_api      TYPE REF TO zasis_if_cts_api.
    DATA auth_checker TYPE REF TO zasis_if_auth_checker.

    "! Reads the database keys of header and items
    METHODS read_tables
      IMPORTING
        ruleset_uuid  TYPE zasis_ruleset_uuid
      RETURNING
        VALUE(tables) TYPE ty_tables.

    "! Maps the tables to entries R3TR TABU with table keys
    METHODS map_to_cts
      IMPORTING
        tables         TYPE ty_tables
      RETURNING
        VALUE(entries) TYPE zasis_if_cts_api=>ty_recording_entries.

    "! Maps CTS messages to return messages
    METHODS map_from_cts
      IMPORTING
        cts_messages    TYPE zasis_if_cts_api=>ty_messages
      RETURNING
        VALUE(messages) TYPE zasis_tt_transport_msg.

    "! Names the request and the number of recorded entries per table
    METHODS describe_success
      IMPORTING
        ruleset_id      TYPE zasis_ruleset_id
        request         TYPE trkorr
        tables          TYPE ty_tables
      RETURNING
        VALUE(messages) TYPE zasis_tt_transport_msg.

    "! Creates a message of class ZASIS_MSGS
    METHODS create_message
      IMPORTING
        type           TYPE bapiret2-type DEFAULT message_type-error
        number         TYPE symsgno
        variable1      TYPE symsgv OPTIONAL
        variable2      TYPE symsgv OPTIONAL
        variable3      TYPE symsgv OPTIONAL
      RETURNING
        VALUE(message) TYPE bapiret2.

ENDCLASS.



CLASS zasis_cl_transport_recorder IMPLEMENTATION.

  METHOD constructor.
    me->cts_api = COND #( WHEN cts_api IS BOUND
                          THEN cts_api
                          ELSE NEW zasis_cl_cts_api( ) ).
    me->auth_checker = COND #( WHEN auth_checker IS BOUND
                               THEN auth_checker
                               ELSE NEW zasis_cl_auth_checker( ) ).
  ENDMETHOD.

  METHOD record.

    " Without a request number CTS would create a new request
    IF transport_request IS INITIAL.
      APPEND create_message( number = message_number-request_missing ) TO messages.
      RETURN.
    ENDIF.

    SELECT SINGLE rulesetid FROM zasis_rulesethd
      WHERE rulesetuuid = @ruleset_uuid
      INTO @DATA(ruleset_id).

    IF sy-subrc <> 0.
      APPEND create_message( number = message_number-not_saved ) TO messages.
      RETURN.
    ENDIF.

    TRY.
        auth_checker->check_change( ruleset_id ).
      CATCH zasis_cx_no_auth.
        APPEND create_message( number    = message_number-no_authorization
                               variable1 = |RuleSet { ruleset_id }| ) TO messages.
        RETURN.
    ENDTRY.

    DATA(request) = CONV trkorr( to_upper( transport_request ) ).
    DATA(tables) = read_tables( ruleset_uuid ).
    DATA(result) = cts_api->insert_objects( entries           = map_to_cts( tables )
                                            transport_request = request ).
    messages = map_from_cts( result-messages ).

    IF result-successful = abap_false.
      APPEND create_message( number    = message_number-not_added
                             variable1 = CONV #( ruleset_id )
                             variable2 = CONV #( request ) ) TO messages.
    ELSEIF result-request IS INITIAL.
      " CTS reports success if the client or the system does not record changes
      APPEND create_message( number    = message_number-nothing_recorded
                             variable1 = CONV #( ruleset_id ) ) TO messages.
    ELSE.
      APPEND LINES OF describe_success( ruleset_id = ruleset_id
                                        request    = result-request
                                        tables     = tables ) TO messages.
    ENDIF.

  ENDMETHOD.

  METHOD read_tables.

    TYPES ty_headers TYPE STANDARD TABLE OF zasis_rulesethd WITH EMPTY KEY.
    TYPES ty_items   TYPE STANDARD TABLE OF zasis_rulesetitm WITH EMPTY KEY.

    " CTS only evaluates the key fields, the other fields stay empty.
    " Created on the heap, because the references are used after this method.
    DATA(headers) = NEW ty_headers( ( client      = sy-mandt
                                      rulesetuuid = ruleset_uuid ) ).
    APPEND VALUE #( table_name     = 'ZASIS_RULESETHD'
                    keys           = headers
                    number_of_keys = 1 ) TO tables.

    SELECT interpretationitm FROM zasis_rulesetitm
      WHERE rulesetuuid = @ruleset_uuid
      ORDER BY interpretationitm
      INTO TABLE @DATA(item_numbers).

    IF sy-subrc <> 0.
      RETURN.
    ENDIF.

    DATA(items) = NEW ty_items( ).
    LOOP AT item_numbers INTO DATA(item_number).
      APPEND VALUE #( client            = sy-mandt
                      rulesetuuid       = ruleset_uuid
                      interpretationitm = item_number-interpretationitm ) TO items->*.
    ENDLOOP.

    APPEND VALUE #( table_name     = 'ZASIS_RULESETITM'
                    keys           = items
                    number_of_keys = lines( item_numbers ) ) TO tables.

  ENDMETHOD.

  METHOD map_to_cts.

    entries = VALUE #( FOR table IN tables
                       ( author       = sy-uname
                         object_entry = VALUE #( object_key    = VALUE #( pgmid    = 'R3TR'
                                                                          object   = 'TABU'
                                                                          obj_name = table-table_name )
                                                 object_tables = VALUE #( ( objname = table-table_name
                                                                            tabkeys = table-keys ) ) ) ) ).

  ENDMETHOD.

  METHOD map_from_cts.

    LOOP AT cts_messages ASSIGNING FIELD-SYMBOL(<cts_message>).
      APPEND VALUE #( type       = <cts_message>-severity
                      id         = <cts_message>-arbgb
                      number     = <cts_message>-msgnr
                      message    = <cts_message>-text
                      message_v1 = VALUE #( <cts_message>-variables[ 1 ]-variable OPTIONAL )
                      message_v2 = VALUE #( <cts_message>-variables[ 2 ]-variable OPTIONAL )
                      message_v3 = VALUE #( <cts_message>-variables[ 3 ]-variable OPTIONAL )
                      message_v4 = VALUE #( <cts_message>-variables[ 4 ]-variable OPTIONAL ) ) TO messages.
    ENDLOOP.

  ENDMETHOD.

  METHOD describe_success.

    APPEND create_message( type      = message_type-success
                           number    = message_number-ruleset_recorded
                           variable1 = CONV #( ruleset_id )
                           variable2 = CONV #( request ) ) TO messages.

    LOOP AT tables ASSIGNING FIELD-SYMBOL(<table>).
      APPEND create_message( type      = message_type-success
                             number    = message_number-table_recorded
                             variable1 = CONV #( <table>-table_name )
                             variable2 = CONV #( request )
                             variable3 = |{ <table>-number_of_keys }| ) TO messages.
    ENDLOOP.

  ENDMETHOD.

  METHOD create_message.

    MESSAGE ID 'ZASIS_MSGS' TYPE type NUMBER number
      WITH variable1 variable2 variable3
      INTO DATA(text).

    message = VALUE #( type       = type
                       id         = 'ZASIS_MSGS'
                       number     = number
                       message    = text
                       message_v1 = variable1
                       message_v2 = variable2
                       message_v3 = variable3 ).

  ENDMETHOD.

ENDCLASS.
