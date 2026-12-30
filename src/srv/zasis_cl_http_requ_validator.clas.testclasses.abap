*"* use this source file for your ABAP unit test classes

CLASS ltcl_mock_request DEFINITION FOR TESTING.
  PUBLIC SECTION.
    INTERFACES zasis_if_http_request.
    DATA mock_path TYPE string.
    DATA mock_method TYPE string.
    DATA mock_body TYPE string.
    DATA mock_content_type TYPE string.
ENDCLASS.

CLASS ltcl_mock_request IMPLEMENTATION.
  METHOD zasis_if_http_request~get_path.
    path = mock_path.
  ENDMETHOD.

  METHOD zasis_if_http_request~get_method.
    method = mock_method.
  ENDMETHOD.

  METHOD zasis_if_http_request~get_header_field.
    IF name = 'content-type'.
      value = mock_content_type.
    ELSE.
      value = ||.
    ENDIF.
  ENDMETHOD.

  METHOD zasis_if_http_request~get_body_text.
    text = mock_body.
  ENDMETHOD.
ENDCLASS.


CLASS ltcl_config_double DEFINITION FOR TESTING.
  PUBLIC SECTION.
    INTERFACES zasis_if_config.
    DATA bulk_max_items TYPE i.
    DATA body_max_length TYPE i.
    DATA string_max_length TYPE i.
    DATA context_max_entries TYPE i.
ENDCLASS.

CLASS ltcl_config_double IMPLEMENTATION.
  METHOD zasis_if_config~get_bulk_max_items.
    max_items = bulk_max_items.
  ENDMETHOD.

  METHOD zasis_if_config~get_body_max_length.
    max_length = body_max_length.
  ENDMETHOD.

  METHOD zasis_if_config~get_string_max_length.
    max_length = string_max_length.
  ENDMETHOD.

  METHOD zasis_if_config~get_context_max_entries.
    max_entries = context_max_entries.
  ENDMETHOD.
ENDCLASS.


CLASS ltcl_validator DEFINITION FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS FINAL.

  PRIVATE SECTION.
    DATA mock TYPE REF TO ltcl_mock_request.
    DATA config TYPE REF TO ltcl_config_double.
    DATA cut  TYPE REF TO zasis_cl_http_requ_validator.

    METHODS setup.

    METHODS test_extract_ruleset_id FOR TESTING RAISING zasis_cx_exc.
    METHODS test_extract_deep_path FOR TESTING RAISING zasis_cx_exc.
    METHODS test_empty_path_raises FOR TESTING.
    METHODS test_single_segment_raises FOR TESTING.
    METHODS test_invalid_route_raises FOR TESTING.
    METHODS test_empty_ruleset_id_raises FOR TESTING.
    METHODS test_validate_content_type_ok FOR TESTING RAISING zasis_cx_exc.
    METHODS test_content_type_wrong_raises FOR TESTING.
    METHODS test_content_type_empty_raises FOR TESTING.
    METHODS test_bulk_route FOR TESTING RAISING zasis_cx_exc.
    METHODS test_non_bulk_route FOR TESTING RAISING zasis_cx_exc.
    METHODS test_bulk_wrong_res_raises FOR TESTING.
    METHODS test_ruleset_named_bulk FOR TESTING RAISING zasis_cx_exc.
    METHODS test_bulk_count_empty_raises FOR TESTING.
    METHODS test_bulk_count_over_max FOR TESTING.
    METHODS test_bulk_count_max_ok FOR TESTING RAISING zasis_cx_exc.
    METHODS test_bulk_count_custom_over FOR TESTING.
    METHODS test_bulk_count_custom_ok FOR TESTING RAISING zasis_cx_exc.
    METHODS test_bulk_ids_ok FOR TESTING RAISING zasis_cx_exc.
    METHODS test_bulk_id_empty_raises FOR TESTING.
    METHODS test_bulk_id_duplicate_raises FOR TESTING.
    METHODS test_bulk_id_blank_raises FOR TESTING.
    METHODS test_bulk_id_first_offender FOR TESTING.

    METHODS test_short_route_named_bulk FOR TESTING RAISING zasis_cx_exc.
    METHODS test_short_bulk_route FOR TESTING RAISING zasis_cx_exc.
    METHODS test_export_route FOR TESTING RAISING zasis_cx_exc.
    METHODS test_empty_last_segment_raises FOR TESTING.
    METHODS test_ruleset_id_max_length_ok FOR TESTING RAISING zasis_cx_exc.
    METHODS test_ruleset_id_too_long FOR TESTING.
    METHODS test_ruleset_id_limit_is_ddic FOR TESTING.
    METHODS test_body_max_length_ok FOR TESTING RAISING zasis_cx_exc.
    METHODS test_body_too_large FOR TESTING.
    METHODS test_input_at_limits_ok FOR TESTING RAISING zasis_cx_exc.
    METHODS test_string_too_long FOR TESTING.
    METHODS test_context_too_many_entries FOR TESTING.

    METHODS assert_limit_exceeded
      IMPORTING
        exc        TYPE REF TO zasis_cx_exc
        exp_textid LIKE if_t100_message=>t100key
        exp_limit  TYPE i.

    METHODS assert_raises_bulk_count
      IMPORTING
        item_count TYPE i
        exp_msgno  TYPE symsgno
      RETURNING
        VALUE(exc) TYPE REF TO zasis_cx_exc.

    METHODS assert_raises_bulk_ids
      IMPORTING
        item_ids   TYPE string_table
        exp_msgno  TYPE symsgno
      RETURNING
        VALUE(exc) TYPE REF TO zasis_cx_exc.
ENDCLASS.

CLASS ltcl_validator IMPLEMENTATION.

  METHOD setup.
    mock = NEW #( ).
    mock->mock_path = '/ruleSetExecution/MyRuleSet'.
    mock->mock_content_type = 'application/json'.
    config = NEW #( ).
    config->bulk_max_items = zasis_constants=>bulk-max_items.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
  ENDMETHOD.

  METHOD test_extract_ruleset_id.
    DATA(id) = cut->extract_ruleset_id( ).
    cl_abap_unit_assert=>assert_equals(
      act = id
      exp = 'MyRuleSet' ).
  ENDMETHOD.

  METHOD test_extract_deep_path.
    mock->mock_path = '/sap/bc/zasis/ruleSet/DeepRS'.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    DATA(id) = cut->extract_ruleset_id( ).
    cl_abap_unit_assert=>assert_equals(
      act = id
      exp = 'DeepRS' ).
  ENDMETHOD.

  METHOD test_bulk_route.
    mock->mock_path = '/sap/bc/zasis/ruleSetExecution/MyRuleSet/bulk'.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    DATA(id) = cut->extract_ruleset_id( ).
    cl_abap_unit_assert=>assert_equals(
      act = id
      exp = 'MyRuleSet' ).
    cl_abap_unit_assert=>assert_true( cut->is_bulk ).
  ENDMETHOD.

  METHOD test_non_bulk_route.
    cut->extract_ruleset_id( ).
    cl_abap_unit_assert=>assert_false( cut->is_bulk ).
  ENDMETHOD.

  METHOD test_ruleset_named_bulk.
    mock->mock_path = '/sap/bc/zasis/ruleSetExecution/bulk'.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    DATA(id) = cut->extract_ruleset_id( ).
    cl_abap_unit_assert=>assert_equals(
      act = id
      exp = 'bulk' ).
    cl_abap_unit_assert=>assert_false( cut->is_bulk ).
  ENDMETHOD.

  METHOD test_bulk_wrong_res_raises.
    mock->mock_path = '/ruleSet/MyRuleSet/bulk'.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    TRY.
        cut->extract_ruleset_id( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = '005' ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_empty_path_raises.
    mock->mock_path = ''.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    TRY.
        cut->extract_ruleset_id( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = '005' ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_single_segment_raises.
    mock->mock_path = '/onlyOneSegment'.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    TRY.
        cut->extract_ruleset_id( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = '005' ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_invalid_route_raises.
    mock->mock_path = '/invalidRoute/MyRuleSet'.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    TRY.
        cut->extract_ruleset_id( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = '005' ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_empty_ruleset_id_raises.
    mock->mock_path = '/ruleSetExecution/'.
    cut = NEW zasis_cl_http_requ_validator( request = mock
                                            config  = config ).
    TRY.
        cut->extract_ruleset_id( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = '005' ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_validate_content_type_ok.
    cut->validate_content_type( ).
  ENDMETHOD.

  METHOD test_content_type_wrong_raises.
    mock->mock_content_type = 'text/plain'.
    TRY.
        cut->validate_content_type( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = '006' ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_content_type_empty_raises.
    mock->mock_content_type = ''.
    TRY.
        cut->validate_content_type( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = '006' ).
    ENDTRY.
  ENDMETHOD.

  METHOD assert_raises_bulk_count.
    TRY.
        cut->validate_bulk_item_count( item_count ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO exc.
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = exp_msgno ).
        cl_abap_unit_assert=>assert_equals(
          act = exc->http_status
          exp = '400' ).
    ENDTRY.
  ENDMETHOD.

  METHOD assert_raises_bulk_ids.
    TRY.
        cut->validate_bulk_item_ids( item_ids ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO exc.
        cl_abap_unit_assert=>assert_equals(
          act = exc->if_t100_message~t100key-msgno
          exp = exp_msgno ).
        cl_abap_unit_assert=>assert_equals(
          act = exc->http_status
          exp = '400' ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_bulk_count_empty_raises.
    assert_raises_bulk_count( item_count = 0
                              exp_msgno  = zasis_cx_exc=>bulk_items_empty-msgno ).
  ENDMETHOD.

  METHOD test_bulk_count_over_max.
    DATA(exc) = assert_raises_bulk_count( item_count = zasis_constants=>bulk-max_items + 1
                                          exp_msgno  = zasis_cx_exc=>bulk_too_many_items-msgno ).
    cl_abap_unit_assert=>assert_equals(
      act = exc->max_items
      exp = zasis_constants=>bulk-max_items ).
  ENDMETHOD.

  METHOD test_bulk_count_max_ok.
    cut->validate_bulk_item_count( zasis_constants=>bulk-max_items ).
    cut->validate_bulk_item_count( 1 ).
  ENDMETHOD.

  METHOD test_bulk_count_custom_over.
    config->bulk_max_items = 3.
    DATA(exc) = assert_raises_bulk_count( item_count = 4
                                          exp_msgno  = zasis_cx_exc=>bulk_too_many_items-msgno ).
    cl_abap_unit_assert=>assert_equals(
      act = exc->max_items
      exp = 3 ).
  ENDMETHOD.

  METHOD test_bulk_count_custom_ok.
    config->bulk_max_items = 100.
    cut->validate_bulk_item_count( 100 ).
  ENDMETHOD.

  METHOD test_bulk_ids_ok.
    cut->validate_bulk_item_ids( VALUE #( ( `a` ) ( `b` ) ( `c` ) ) ).
  ENDMETHOD.

  METHOD test_bulk_id_empty_raises.
    DATA(exc) = assert_raises_bulk_ids( item_ids  = VALUE #( ( `a` ) ( `` ) ( `c` ) )
                                        exp_msgno = zasis_cx_exc=>bulk_item_id_missing-msgno ).
    cl_abap_unit_assert=>assert_equals(
      act = exc->item_position
      exp = 2 ).
  ENDMETHOD.

  METHOD test_bulk_id_duplicate_raises.
    DATA(exc) = assert_raises_bulk_ids( item_ids  = VALUE #( ( `a` ) ( `b` ) ( `a` ) )
                                        exp_msgno = zasis_cx_exc=>bulk_item_id_duplicate-msgno ).
    cl_abap_unit_assert=>assert_equals(
      act = exc->item_id
      exp = `a` ).
  ENDMETHOD.

  METHOD test_bulk_id_blank_raises.
    DATA(exc) = assert_raises_bulk_ids( item_ids  = VALUE #( ( `a` ) ( `  ` ) )
                                        exp_msgno = zasis_cx_exc=>bulk_item_id_missing-msgno ).
    cl_abap_unit_assert=>assert_equals(
      act = exc->item_position
      exp = 2 ).
  ENDMETHOD.

  METHOD test_bulk_id_first_offender.
    DATA(exc) = assert_raises_bulk_ids( item_ids  = VALUE #( ( `a` ) ( `b` ) ( `b` ) ( `a` ) ( `` ) )
                                        exp_msgno = zasis_cx_exc=>bulk_item_id_duplicate-msgno ).
    cl_abap_unit_assert=>assert_equals(
      act = exc->item_id
      exp = `b` ).
  ENDMETHOD.

  METHOD test_short_route_named_bulk.
    mock->mock_path = '/ruleSetExecution/bulk'.

    DATA(id) = cut->extract_ruleset_id( ).

    cl_abap_unit_assert=>assert_equals( act = id
                                        exp = 'bulk' ).
    cl_abap_unit_assert=>assert_false( cut->is_bulk ).
  ENDMETHOD.

  METHOD test_short_bulk_route.
    mock->mock_path = '/ruleSetExecution/MyRuleSet/bulk'.

    DATA(id) = cut->extract_ruleset_id( ).

    cl_abap_unit_assert=>assert_equals( act = id
                                        exp = 'MyRuleSet' ).
    cl_abap_unit_assert=>assert_true( cut->is_bulk ).
    cl_abap_unit_assert=>assert_equals( act = cut->path_elements
                                        exp = VALUE string_table( ( `ruleSetExecution` ) ( `MyRuleSet` ) ) ).
  ENDMETHOD.

  METHOD test_export_route.
    mock->mock_path = '/ruleSetExport/MyRuleSet'.

    cl_abap_unit_assert=>assert_equals( act = cut->extract_ruleset_id( )
                                        exp = 'MyRuleSet' ).
  ENDMETHOD.

  METHOD test_empty_last_segment_raises.
    " SPLIT drops only the last empty segment, so two trailing slashes leave an empty RuleSet ID
    mock->mock_path = '/ruleSetExecution//'.

    TRY.
        cut->extract_ruleset_id( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>invalid_api_route ).
    ENDTRY.
  ENDMETHOD.

  METHOD assert_limit_exceeded.
    cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                        exp = exp_textid ).
    cl_abap_unit_assert=>assert_equals( act = exc->limit
                                        exp = exp_limit ).
    cl_abap_unit_assert=>assert_equals( act = exc->http_status
                                        exp = '400' ).
  ENDMETHOD.

  METHOD test_ruleset_id_max_length_ok.
    mock->mock_path = '/ruleSet/ABCDEFGHIJKL'.

    cl_abap_unit_assert=>assert_equals( act = cut->extract_ruleset_id( )
                                        exp = 'ABCDEFGHIJKL' ).
  ENDMETHOD.

  METHOD test_ruleset_id_too_long.
    mock->mock_path = '/ruleSet/ABCDEFGHIJKLM'.

    TRY.
        cut->extract_ruleset_id( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        assert_limit_exceeded( exc        = exc
                               exp_textid = zasis_cx_exc=>ruleset_id_too_long
                               exp_limit  = 12 ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_ruleset_id_limit_is_ddic.
    " The constant must follow the data element: the assignment truncates to the DDIC length
    DATA(ruleset_id) = CONV zasis_ruleset_id( repeat( val = `A`
                                                      occ = zasis_constants=>input_limit-ruleset_id_length + 1 ) ).

    cl_abap_unit_assert=>assert_equals( act = strlen( ruleset_id )
                                        exp = zasis_constants=>input_limit-ruleset_id_length ).
  ENDMETHOD.

  METHOD test_body_max_length_ok.
    config->body_max_length = 5.
    mock->mock_body = `12345`.
    cut->validate_body( ).
  ENDMETHOD.

  METHOD test_body_too_large.
    config->body_max_length = 5.
    mock->mock_body = `123456`.

    TRY.
        cut->validate_body( ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        assert_limit_exceeded( exc        = exc
                               exp_textid = zasis_cx_exc=>body_too_large
                               exp_limit  = 5 ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_input_at_limits_ok.
    config->string_max_length = 3.
    config->context_max_entries = 2.
    cut->validate_interpretation_input( string_to_be_interpreted = `abc`
                                        context                  = VALUE #( ( ctx_key = 'a' ) ( ctx_key = 'b' ) ) ).
  ENDMETHOD.

  METHOD test_string_too_long.
    config->string_max_length = 3.
    config->context_max_entries = 2.

    TRY.
        cut->validate_interpretation_input( string_to_be_interpreted = `abcd`
                                            context                  = VALUE #( ) ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        assert_limit_exceeded( exc        = exc
                               exp_textid = zasis_cx_exc=>string_too_long
                               exp_limit  = 3 ).
    ENDTRY.
  ENDMETHOD.

  METHOD test_context_too_many_entries.
    config->string_max_length = 3.
    config->context_max_entries = 1.

    TRY.
        cut->validate_interpretation_input( string_to_be_interpreted = `abc`
                                            context                  = VALUE #( ( ctx_key = 'a' ) ( ctx_key = 'b' ) ) ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        assert_limit_exceeded( exc        = exc
                               exp_textid = zasis_cx_exc=>context_too_many_entries
                               exp_limit  = 1 ).
    ENDTRY.
  ENDMETHOD.

ENDCLASS.


" Without an injected double the validator reads the limit through zasis_cl_config
CLASS ltcl_default_config DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    CLASS-DATA sql_environment TYPE REF TO if_osql_test_environment.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.

    METHODS uses_default_config FOR TESTING.
ENDCLASS.


CLASS ltcl_default_config IMPLEMENTATION.

  METHOD class_setup.
    sql_environment = cl_osql_test_environment=>create( VALUE #( ( 'ZASIS_CONFIG' ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    sql_environment->destroy( ).
  ENDMETHOD.

  METHOD setup.
    sql_environment->clear_doubles( ).
  ENDMETHOD.

  METHOD uses_default_config.
    DATA rows TYPE STANDARD TABLE OF zasis_config WITH EMPTY KEY.
    rows = VALUE #( ( config_key = 'BULK_MAX' config_value = '7' ) ).
    sql_environment->insert_test_data( rows ).
    DATA(cut) = NEW zasis_cl_http_requ_validator( request = NEW ltcl_mock_request( ) ).

    TRY.
        cut->validate_bulk_item_count( 8 ).
        cl_abap_unit_assert=>fail( msg = 'Expected exception' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>bulk_too_many_items ).
        cl_abap_unit_assert=>assert_equals( act = exc->max_items
                                            exp = 7 ).
    ENDTRY.
  ENDMETHOD.

ENDCLASS.
