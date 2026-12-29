CLASS ltcl_forbidden DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PUBLIC SECTION.
    INTERFACES zasis_if_http_request.
    INTERFACES zasis_if_http_response.
  PRIVATE SECTION.
    DATA sql_environment TYPE REF TO if_osql_test_environment.
    DATA request_method TYPE string.
    DATA request_path TYPE string.
    DATA status_code TYPE i.
    DATA status_reason TYPE string.
    DATA content_type TYPE string.
    DATA body TYPE string.
    METHODS setup.
    METHODS teardown.
    METHODS denied_get FOR TESTING.
    METHODS denied_execution_after_read FOR TESTING.
    METHODS assert_forbidden.
ENDCLASS.

CLASS ltcl_forbidden IMPLEMENTATION.
  METHOD setup.
    zasis_cl_ruleset_factory=>clear_cache( ).
    sql_environment = cl_osql_test_environment=>create( VALUE #( ( 'ZASIS_RULESETHD' )
                                                                 ( 'ZASIS_RULESETITM' )
                                                                 ( 'ZASIS_CONFIG' ) ) ).
    DATA(role) = VALUE cl_aunit_auth_check_types_def=>role_auth_objects(
      ( object = 'ZASIS_GRL' authorizations = VALUE #( ( VALUE #(
        ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = '03' ) ) )
        ( fieldname = 'ZASIS_RULE' fieldvalues = VALUE #( ( lower_value = 'READ_ONLY' ) ) ) ) ) ) ) ).
    cl_aunit_authority_check=>get_controller( )->restrict_authorizations_to(
      cl_aunit_authority_check=>create_auth_object_set( VALUE #( ( role_authorizations = role ) ) ) ).
  ENDMETHOD.

  METHOD teardown.
    cl_aunit_authority_check=>get_controller( )->reset( ).
    zasis_cl_ruleset_factory=>clear_cache( ).
    sql_environment->destroy( ).
  ENDMETHOD.

  METHOD zasis_if_http_request~get_method.
    method = request_method.
  ENDMETHOD.

  METHOD zasis_if_http_request~get_path.
    path = request_path.
  ENDMETHOD.

  METHOD zasis_if_http_request~get_header_field.
    IF name = 'content-type'.
      value = 'application/json'.
    ENDIF.
  ENDMETHOD.

  METHOD zasis_if_http_request~get_body_text.
    text = `{"string_to_be_interpreted":"sample"}`.
  ENDMETHOD.

  METHOD zasis_if_http_response~set_status.
    status_code = code.
    status_reason = reason.
  ENDMETHOD.

  METHOD zasis_if_http_response~set_header_field.
    IF name = 'Content-Type'.
      content_type = value.
    ENDIF.
  ENDMETHOD.

  METHOD zasis_if_http_response~set_body_text.
    body = text.
  ENDMETHOD.

  METHOD denied_get.
    request_method = 'GET'.
    request_path = '/ruleSet/DENIED'.
    NEW zasis_cl_http_handler_core( request  = me
                                    response = me )->handle_request( ).
    assert_forbidden( ).
  ENDMETHOD.

  METHOD denied_execution_after_read.
    DATA headers TYPE STANDARD TABLE OF zasis_rulesethd WITH EMPTY KEY.
    DATA items TYPE STANDARD TABLE OF zasis_rulesetitm WITH EMPTY KEY.
    headers = VALUE #( ( rulesetuuid = '00000000000000000000000000000001' rulesetid = 'READ_ONLY' ) ).
    items = VALUE #( ( rulesetuuid = '00000000000000000000000000000001' interpretationitm = '0001' ) ).
    sql_environment->insert_test_data( headers ).
    sql_environment->insert_test_data( items ).
    request_method = 'POST'.
    request_path = '/ruleSetExecution/READ_ONLY'.
    NEW zasis_cl_http_handler_core( request  = me
                                    response = me )->handle_request( ).

    " A denied read would also return 403, but would not populate the cache.
    cl_abap_unit_assert=>assert_true( xsdbool( line_exists( zasis_cl_ruleset_factory=>ruleset_refs[ ruleset_id = 'READ_ONLY' ] ) ) ).
    assert_forbidden( ).
  ENDMETHOD.

  METHOD assert_forbidden.
    cl_abap_unit_assert=>assert_equals( act = status_code
                                        exp = 403 ).
    cl_abap_unit_assert=>assert_equals( act = status_reason
                                        exp = 'Forbidden' ).
    cl_abap_unit_assert=>assert_equals( act = content_type
                                        exp = 'application/json' ).

    DATA(envelope) = VALUE zasis_cl_http_error_response=>ty_error_envelope( ).
    /ui2/cl_json=>deserialize( EXPORTING json = body CHANGING data = envelope ).
    DATA(denial) = NEW zasis_cx_no_auth( ).
    DATA(key) = denial->if_t100_message~t100key.
    cl_abap_unit_assert=>assert_equals( act = envelope-error-status
                                        exp = '403' ).
    cl_abap_unit_assert=>assert_equals( act = envelope-error-code
                                        exp = |{ key-msgid }/{ key-msgno }| ).
    cl_abap_unit_assert=>assert_equals( act = envelope-error-message
                                        exp = denial->get_text( ) ).
  ENDMETHOD.
ENDCLASS.
