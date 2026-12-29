CLASS ltd_cts_api DEFINITION FINAL FOR TESTING.

  PUBLIC SECTION.
    INTERFACES zasis_if_cts_api.

    DATA next_result       TYPE zasis_if_cts_api=>ty_result.
    DATA recorded_entries  TYPE zasis_if_cts_api=>ty_recording_entries READ-ONLY.
    DATA requested_request TYPE trkorr READ-ONLY.
    DATA number_of_calls   TYPE i READ-ONLY.

ENDCLASS.

CLASS ltd_cts_api IMPLEMENTATION.

  METHOD zasis_if_cts_api~insert_objects.
    number_of_calls += 1.
    recorded_entries = entries.
    requested_request = transport_request.
    result = next_result.
  ENDMETHOD.

ENDCLASS.


CLASS lcx_technical_error DEFINITION INHERITING FROM cx_no_check FINAL FOR TESTING.
ENDCLASS.


CLASS ltd_auth_checker DEFINITION FINAL FOR TESTING.

  PUBLIC SECTION.
    INTERFACES zasis_if_auth_checker.

    DATA is_authorized   TYPE abap_bool VALUE abap_true.
    DATA technical_error TYPE REF TO lcx_technical_error.
    DATA checked_ruleset TYPE zasis_ruleset_id READ-ONLY.

ENDCLASS.

CLASS ltd_auth_checker IMPLEMENTATION.

  METHOD zasis_if_auth_checker~check_change.
    checked_ruleset = ruleset_id.
    IF technical_error IS BOUND.
      RAISE EXCEPTION technical_error.
    ENDIF.
    IF is_authorized = abap_false.
      RAISE EXCEPTION NEW zasis_cx_no_auth( ).
    ENDIF.
  ENDMETHOD.

  METHOD zasis_if_auth_checker~check_create.
    cl_abap_unit_assert=>fail( 'Recording must check the change authorization' ).
  ENDMETHOD.

  METHOD zasis_if_auth_checker~check_execute.
    cl_abap_unit_assert=>fail( 'Recording must check the change authorization' ).
  ENDMETHOD.

  METHOD zasis_if_auth_checker~check_read.
    cl_abap_unit_assert=>fail( 'Recording must check the change authorization' ).
  ENDMETHOD.

ENDCLASS.


CLASS ltcl_transport_recorder DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    CONSTANTS:
      BEGIN OF uuid,
        ruleset       TYPE zasis_ruleset_uuid VALUE '000000000000000000000000000000A1',
        other_ruleset TYPE zasis_ruleset_uuid VALUE '000000000000000000000000000000A2',
        item_1        TYPE zasis_ruleset_uuid VALUE '000000000000000000000000000000B1',
        item_2        TYPE zasis_ruleset_uuid VALUE '000000000000000000000000000000B2',
        other_item    TYPE zasis_ruleset_uuid VALUE '000000000000000000000000000000B3',
      END OF uuid.
    CONSTANTS transport_request TYPE trkorr VALUE 'A4HK900001'.

    CLASS-DATA sql_environment TYPE REF TO if_osql_test_environment.

    DATA cts_api      TYPE REF TO ltd_cts_api.
    DATA auth_checker TYPE REF TO ltd_auth_checker.
    DATA cut          TYPE REF TO zasis_cl_transport_recorder.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.

    METHODS records_header_key FOR TESTING.
    METHODS records_only_own_item_keys FOR TESTING.
    METHODS ruleset_without_items FOR TESTING.
    METHODS success_reports_request FOR TESTING.
    METHODS success_reports_each_table FOR TESTING.
    METHODS success_keeps_cts_messages FOR TESTING.
    METHODS request_is_upper_case FOR TESTING.
    METHODS missing_request_is_rejected FOR TESTING.
    METHODS unsaved_ruleset_is_rejected FOR TESTING.
    METHODS missing_auth_is_rejected FOR TESTING.
    METHODS technical_error_is_not_hidden FOR TESTING.
    METHODS cts_error_is_forwarded FOR TESTING.
    METHODS error_without_cts_message FOR TESTING.
    METHODS nothing_recorded_is_error FOR TESTING.

    METHODS given_ruleset_without_items.
    METHODS given_items.

    METHODS assert_message
      IMPORTING message TYPE bapiret2
                type    TYPE bapiret2-type
                number  TYPE symsgno
                text    TYPE string.

    METHODS assert_rejected
      IMPORTING messages TYPE zasis_tt_transport_msg
                number   TYPE symsgno
                text     TYPE string.
ENDCLASS.

CLASS ltcl_transport_recorder IMPLEMENTATION.

  METHOD class_setup.
    sql_environment = cl_osql_test_environment=>create( VALUE #( ( 'ZASIS_RULESETHD' )
                                                                 ( 'ZASIS_RULESETITM' ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    sql_environment->destroy( ).
  ENDMETHOD.

  METHOD setup.
    sql_environment->clear_doubles( ).
    cts_api = NEW #( ).
    cts_api->next_result = VALUE #( successful = abap_true
                                    request    = transport_request ).
    auth_checker = NEW #( ).
    cut = NEW #( cts_api      = cts_api
                 auth_checker = auth_checker ).
  ENDMETHOD.

  METHOD given_ruleset_without_items.
    DATA headers TYPE STANDARD TABLE OF zasis_rulesethd WITH EMPTY KEY.
    headers = VALUE #( ( client      = sy-mandt
                         rulesetuuid = uuid-ruleset
                         rulesetid   = 'BATCH' ) ).
    sql_environment->insert_test_data( headers ).
  ENDMETHOD.

  METHOD given_items.
    DATA items TYPE STANDARD TABLE OF zasis_rulesetitm WITH EMPTY KEY.
    items = VALUE #( client = sy-mandt
                     ( rulesetuuid       = uuid-ruleset
                       interpretationitm = uuid-item_1 )
                     ( rulesetuuid       = uuid-ruleset
                       interpretationitm = uuid-item_2 )
                     ( rulesetuuid       = uuid-other_ruleset
                       interpretationitm = uuid-other_item ) ).
    sql_environment->insert_test_data( items ).
  ENDMETHOD.

  METHOD assert_message.
    cl_abap_unit_assert=>assert_equals( act = message-type
                                        exp = type ).
    cl_abap_unit_assert=>assert_equals( act = message-id
                                        exp = 'ZASIS_MSGS' ).
    cl_abap_unit_assert=>assert_equals( act = message-number
                                        exp = number ).
    cl_abap_unit_assert=>assert_equals( act = message-message
                                        exp = text ).
  ENDMETHOD.

  METHOD assert_rejected.
    cl_abap_unit_assert=>assert_equals( act = lines( messages )
                                        exp = 1 ).
    assert_message( message = messages[ 1 ]
                    type    = 'E'
                    number  = number
                    text    = text ).
    cl_abap_unit_assert=>assert_equals( act = cts_api->number_of_calls
                                        exp = 0
                                        msg = 'CTS must not be called' ).
  ENDMETHOD.

  METHOD records_header_key.
    FIELD-SYMBOLS <keys> TYPE STANDARD TABLE.
    DATA exp_keys TYPE STANDARD TABLE OF zasis_rulesethd WITH EMPTY KEY.

    given_ruleset_without_items( ).
    given_items( ).

    cut->record( ruleset_uuid      = uuid-ruleset
                 transport_request = transport_request ).

    DATA(entry) = cts_api->recorded_entries[ 1 ].
    cl_abap_unit_assert=>assert_equals( act = entry-author
                                        exp = sy-uname ).
    cl_abap_unit_assert=>assert_equals( act = entry-object_entry-object_key-pgmid
                                        exp = 'R3TR' ).
    cl_abap_unit_assert=>assert_equals( act = entry-object_entry-object_key-object
                                        exp = 'TABU' ).
    cl_abap_unit_assert=>assert_equals( act = entry-object_entry-object_key-obj_name
                                        exp = 'ZASIS_RULESETHD' ).
    cl_abap_unit_assert=>assert_equals( act = lines( entry-object_entry-object_tables )
                                        exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = entry-object_entry-object_tables[ 1 ]-objname
                                        exp = 'ZASIS_RULESETHD' ).

    exp_keys = VALUE #( ( client      = sy-mandt
                          rulesetuuid = uuid-ruleset ) ).
    ASSIGN entry-object_entry-object_tables[ 1 ]-tabkeys->* TO <keys>.
    cl_abap_unit_assert=>assert_equals( act = <keys>
                                        exp = exp_keys ).
  ENDMETHOD.

  METHOD records_only_own_item_keys.
    FIELD-SYMBOLS <keys> TYPE STANDARD TABLE.
    DATA exp_keys TYPE STANDARD TABLE OF zasis_rulesetitm WITH EMPTY KEY.

    given_ruleset_without_items( ).
    given_items( ).

    cut->record( ruleset_uuid      = uuid-ruleset
                 transport_request = transport_request ).

    cl_abap_unit_assert=>assert_equals( act = lines( cts_api->recorded_entries )
                                        exp = 2 ).
    DATA(entry) = cts_api->recorded_entries[ 2 ].
    cl_abap_unit_assert=>assert_equals( act = entry-object_entry-object_key-obj_name
                                        exp = 'ZASIS_RULESETITM' ).
    cl_abap_unit_assert=>assert_equals( act = entry-object_entry-object_tables[ 1 ]-objname
                                        exp = 'ZASIS_RULESETITM' ).

    exp_keys = VALUE #( client      = sy-mandt
                        rulesetuuid = uuid-ruleset
                        ( interpretationitm = uuid-item_1 )
                        ( interpretationitm = uuid-item_2 ) ).
    ASSIGN entry-object_entry-object_tables[ 1 ]-tabkeys->* TO <keys>.
    cl_abap_unit_assert=>assert_equals( act = <keys>
                                        exp = exp_keys ).
  ENDMETHOD.

  METHOD ruleset_without_items.
    given_ruleset_without_items( ).

    DATA(messages) = cut->record( ruleset_uuid      = uuid-ruleset
                                  transport_request = transport_request ).

    cl_abap_unit_assert=>assert_equals( act = lines( cts_api->recorded_entries )
                                        exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = lines( messages )
                                        exp = 2 ).
  ENDMETHOD.

  METHOD success_reports_request.
    given_ruleset_without_items( ).

    DATA(messages) = cut->record( ruleset_uuid      = uuid-ruleset
                                  transport_request = transport_request ).

    assert_message( message = messages[ 1 ]
                    type    = 'S'
                    number  = '037'
                    text    = `RuleSet BATCH is recorded in transport request A4HK900001` ).
    cl_abap_unit_assert=>assert_equals( act = messages[ 1 ]-message_v1
                                        exp = 'BATCH' ).
    cl_abap_unit_assert=>assert_equals( act = messages[ 1 ]-message_v2
                                        exp = 'A4HK900001' ).
    cl_abap_unit_assert=>assert_equals( act = auth_checker->checked_ruleset
                                        exp = 'BATCH' ).
  ENDMETHOD.

  METHOD success_reports_each_table.
    given_ruleset_without_items( ).
    given_items( ).

    DATA(messages) = cut->record( ruleset_uuid      = uuid-ruleset
                                  transport_request = transport_request ).

    cl_abap_unit_assert=>assert_equals( act = lines( messages )
                                        exp = 3 ).
    assert_message( message = messages[ 2 ]
                    type    = 'S'
                    number  = '038'
                    text    = `Recorded entries of table ZASIS_RULESETHD in request A4HK900001: 1` ).
    assert_message( message = messages[ 3 ]
                    type    = 'S'
                    number  = '038'
                    text    = `Recorded entries of table ZASIS_RULESETITM in request A4HK900001: 2` ).
    cl_abap_unit_assert=>assert_equals( act = messages[ 3 ]-message_v3
                                        exp = '2' ).
  ENDMETHOD.

  METHOD success_keeps_cts_messages.
    given_ruleset_without_items( ).
    cts_api->next_result-messages = VALUE #( ( severity = 'S'
                                               arbgb    = 'CTS_WBO_API'
                                               msgnr    = '055' ) ).

    DATA(messages) = cut->record( ruleset_uuid      = uuid-ruleset
                                  transport_request = transport_request ).

    cl_abap_unit_assert=>assert_equals( act = lines( messages )
                                        exp = 3 ).
    cl_abap_unit_assert=>assert_equals( act = messages[ 1 ]-number
                                        exp = '055' ).
  ENDMETHOD.

  METHOD request_is_upper_case.
    given_ruleset_without_items( ).

    cut->record( ruleset_uuid      = uuid-ruleset
                 transport_request = 'a4hk900001' ).

    cl_abap_unit_assert=>assert_equals( act = cts_api->requested_request
                                        exp = 'A4HK900001' ).
  ENDMETHOD.

  METHOD missing_request_is_rejected.
    given_ruleset_without_items( ).

    assert_rejected( messages = cut->record( ruleset_uuid      = uuid-ruleset
                                             transport_request = '' )
                     number   = '036'
                     text     = `Enter a transport request` ).
  ENDMETHOD.

  METHOD unsaved_ruleset_is_rejected.
    assert_rejected( messages = cut->record( ruleset_uuid      = uuid-ruleset
                                             transport_request = transport_request )
                     number   = '035'
                     text     = `RuleSet has no saved version. Save it before adding it to a request.` ).
  ENDMETHOD.

  METHOD missing_auth_is_rejected.
    given_ruleset_without_items( ).
    auth_checker->is_authorized = abap_false.

    assert_rejected( messages = cut->record( ruleset_uuid      = uuid-ruleset
                                             transport_request = transport_request )
                     number   = '010'
                     text     = `Missing Authorization for RuleSet BATCH` ).
  ENDMETHOD.

  METHOD technical_error_is_not_hidden.
    given_ruleset_without_items( ).
    auth_checker->technical_error = NEW #( ).

    TRY.
        cut->record( ruleset_uuid      = uuid-ruleset
                     transport_request = transport_request ).
        cl_abap_unit_assert=>fail( 'A technical error must not be reported as missing authorization' ).
      CATCH lcx_technical_error INTO DATA(error).
        cl_abap_unit_assert=>assert_equals( act = error
                                            exp = auth_checker->technical_error ).
    ENDTRY.
  ENDMETHOD.

  METHOD cts_error_is_forwarded.
    given_ruleset_without_items( ).
    cts_api->next_result = VALUE #( successful = abap_false
                                    messages   = VALUE #( ( severity  = 'E'
                                                            arbgb     = 'CTS_WBO_API'
                                                            msgnr     = '038'
                                                            variables = VALUE #( ( variable = 'A4HK900001' )
                                                                                 ( variable = 'R' )
                                                                                 ( variable = 'THIRD' )
                                                                                 ( variable = 'FOURTH' ) )
                                                            text      = 'Request is already released' ) ) ).

    DATA(messages) = cut->record( ruleset_uuid      = uuid-ruleset
                                  transport_request = transport_request ).

    cl_abap_unit_assert=>assert_equals( act = lines( messages )
                                        exp = 2 ).
    DATA(cts_message) = messages[ 1 ].
    cl_abap_unit_assert=>assert_equals( act = cts_message-type
                                        exp = 'E' ).
    cl_abap_unit_assert=>assert_equals( act = cts_message-id
                                        exp = 'CTS_WBO_API' ).
    cl_abap_unit_assert=>assert_equals( act = cts_message-number
                                        exp = '038' ).
    cl_abap_unit_assert=>assert_equals( act = cts_message-message
                                        exp = 'Request is already released' ).
    cl_abap_unit_assert=>assert_equals( act = cts_message-message_v1
                                        exp = 'A4HK900001' ).
    cl_abap_unit_assert=>assert_equals( act = cts_message-message_v2
                                        exp = 'R' ).
    cl_abap_unit_assert=>assert_equals( act = cts_message-message_v3
                                        exp = 'THIRD' ).
    cl_abap_unit_assert=>assert_equals( act = cts_message-message_v4
                                        exp = 'FOURTH' ).
    assert_message( message = messages[ 2 ]
                    type    = 'E'
                    number  = '040'
                    text    = `RuleSet BATCH could not be added to transport request A4HK900001` ).
  ENDMETHOD.

  METHOD error_without_cts_message.
    given_ruleset_without_items( ).
    cts_api->next_result = VALUE #( successful = abap_false ).

    DATA(messages) = cut->record( ruleset_uuid      = uuid-ruleset
                                  transport_request = transport_request ).

    cl_abap_unit_assert=>assert_equals( act = lines( messages )
                                        exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = messages[ 1 ]-number
                                        exp = '040' ).
  ENDMETHOD.

  METHOD nothing_recorded_is_error.
    given_ruleset_without_items( ).
    cts_api->next_result = VALUE #( successful = abap_true
                                    messages   = VALUE #( ( severity = 'S'
                                                            arbgb    = 'CTS_WBO_API'
                                                            msgnr    = '060' ) ) ).

    DATA(messages) = cut->record( ruleset_uuid      = uuid-ruleset
                                  transport_request = transport_request ).

    cl_abap_unit_assert=>assert_equals( act = lines( messages )
                                        exp = 2 ).
    assert_message( message = messages[ 2 ]
                    type    = 'E'
                    number  = '039'
                    text    = `Nothing recorded: change recording is not active for RuleSet BATCH` ).
  ENDMETHOD.

ENDCLASS.
