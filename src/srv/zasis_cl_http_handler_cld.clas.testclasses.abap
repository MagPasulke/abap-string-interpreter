CLASS ltcl_cloud_http DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PUBLIC SECTION.
    INTERFACES if_web_http_request PARTIALLY IMPLEMENTED.
    INTERFACES if_web_http_response PARTIALLY IMPLEMENTED.
  PRIVATE SECTION.
    DATA request TYPE REF TO zasis_if_http_request.
    DATA request_method TYPE string VALUE 'PUT'.
    DATA cause TYPE REF TO cx_web_message_error.
    DATA status_code TYPE i.
    DATA status_reason TYPE string.
    DATA header_name TYPE string.
    DATA header_value TYPE string.
    DATA body TYPE string.
    METHODS setup.
    METHODS reads_request FOR TESTING RAISING cx_static_check.
    METHODS writes_response FOR TESTING.
    METHODS dispatches_unsupported_method FOR TESTING.
    METHODS path_error FOR TESTING.
    METHODS returns_500_on_read_error FOR TESTING.
    METHODS header_error FOR TESTING.
    METHODS body_error FOR TESTING.
    METHODS assert_read_error IMPORTING error TYPE REF TO zasis_cx_exc.
ENDCLASS.

CLASS ltcl_cloud_http IMPLEMENTATION.
  METHOD setup.
    request = NEW lcl_cld_request( me ).
  ENDMETHOD.

  METHOD if_web_http_request~get_method.
    " The open-abap and abaplint interfaces name the result R_VALUE and METHOD respectively.
    ASSIGN ('R_VALUE') TO FIELD-SYMBOL(<result>).
    IF <result> IS NOT ASSIGNED.
      ASSIGN ('METHOD') TO <result>.
      cl_abap_unit_assert=>assert_true( xsdbool( <result> IS ASSIGNED ) ).
    ENDIF.
    <result> = request_method.
  ENDMETHOD.

  METHOD if_web_http_request~get_header_field.
    IF cause IS BOUND.
      RAISE EXCEPTION cause.
    ENDIF.
    CASE i_name.
      WHEN '~path'.
        r_value = `/ruleSet/Scan01`.
      WHEN 'X-Trace'.
        r_value = `abc-123`.
    ENDCASE.
  ENDMETHOD.

  METHOD if_web_http_request~get_text.
    IF cause IS BOUND.
      RAISE EXCEPTION cause.
    ENDIF.
    r_value = `{"input":"Scan01"}`.
  ENDMETHOD.

  METHOD if_web_http_response~set_status.
    status_code = i_code.
    status_reason = i_reason.
  ENDMETHOD.

  METHOD if_web_http_response~set_header_field.
    header_name = i_name.
    header_value = i_value.
  ENDMETHOD.

  METHOD if_web_http_response~set_text.
    body = i_text.
  ENDMETHOD.

  METHOD reads_request.
    cl_abap_unit_assert=>assert_equals( act = request->get_path( )
                                        exp = `/ruleSet/Scan01` ).
    cl_abap_unit_assert=>assert_equals( act = request->get_method( )
                                        exp = `PUT` ).
    cl_abap_unit_assert=>assert_equals( act = request->get_header_field( `X-Trace` )
                                        exp = `abc-123` ).
    cl_abap_unit_assert=>assert_equals( act = request->get_body_text( )
                                        exp = `{"input":"Scan01"}` ).
  ENDMETHOD.

  METHOD writes_response.
    DATA(response) = CAST zasis_if_http_response( NEW lcl_cld_response( me ) ).
    response->set_status( code   = 202
                          reason = `Accepted` ).
    response->set_header_field( name  = `X-Trace`
                                value = `trace-42` ).
    response->set_body_text( `{"accepted":true}` ).

    cl_abap_unit_assert=>assert_equals( act = status_code
                                        exp = 202 ).
    cl_abap_unit_assert=>assert_equals( act = status_reason
                                        exp = `Accepted` ).
    cl_abap_unit_assert=>assert_equals( act = header_name
                                        exp = `X-Trace` ).
    cl_abap_unit_assert=>assert_equals( act = header_value
                                        exp = `trace-42` ).
    cl_abap_unit_assert=>assert_equals( act = body
                                        exp = `{"accepted":true}` ).
  ENDMETHOD.

  METHOD dispatches_unsupported_method.
    DATA envelope TYPE zasis_cl_http_error_response=>ty_error_envelope.
    NEW zasis_cl_http_handler_cld( )->if_http_service_extension~handle_request(
      request  = me
      response = me ).

    cl_abap_unit_assert=>assert_equals( act = status_code
                                        exp = 405 ).
    cl_abap_unit_assert=>assert_equals( act = header_name
                                        exp = `Content-Type` ).
    cl_abap_unit_assert=>assert_equals( act = header_value
                                        exp = `application/json` ).
    /ui2/cl_json=>deserialize( EXPORTING json = body CHANGING data = envelope ).
    cl_abap_unit_assert=>assert_equals( act = envelope-error-code
                                        exp = `ZASIS_MSGS/016` ).
    cl_abap_unit_assert=>assert_equals( act = envelope-error-status
                                        exp = `405` ).
    cl_abap_unit_assert=>assert_equals( act = envelope-error-message
                                        exp = status_reason ).
  ENDMETHOD.

  METHOD path_error.
    cause = NEW #( ).
    TRY.
        request->get_path( ).
        cl_abap_unit_assert=>fail( ).
      CATCH zasis_cx_exc INTO DATA(error).
        assert_read_error( error ).
    ENDTRY.
  ENDMETHOD.

  METHOD returns_500_on_read_error.
    DATA envelope TYPE zasis_cl_http_error_response=>ty_error_envelope.
    request_method = `GET`.
    cause = NEW #( ).
    NEW zasis_cl_http_handler_cld( )->if_http_service_extension~handle_request(
      request  = me
      response = me ).

    cl_abap_unit_assert=>assert_equals( act = status_code
                                        exp = 500 ).
    /ui2/cl_json=>deserialize( EXPORTING json = body CHANGING data = envelope ).
    cl_abap_unit_assert=>assert_equals( act = envelope-error-code
                                        exp = `ZASIS_MSGS/017` ).
    cl_abap_unit_assert=>assert_equals( act = envelope-error-status
                                        exp = `500` ).
  ENDMETHOD.

  METHOD header_error.
    cause = NEW #( ).
    TRY.
        request->get_header_field( `X-Trace` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zasis_cx_exc INTO DATA(error).
        assert_read_error( error ).
    ENDTRY.
  ENDMETHOD.

  METHOD body_error.
    cause = NEW #( ).
    TRY.
        request->get_body_text( ).
        cl_abap_unit_assert=>fail( ).
      CATCH zasis_cx_exc INTO DATA(error).
        assert_read_error( error ).
    ENDTRY.
  ENDMETHOD.

  METHOD assert_read_error.
    cl_abap_unit_assert=>assert_equals( act = error->if_t100_message~t100key
                                        exp = zasis_cx_exc=>http_request_read_error ).
    cl_abap_unit_assert=>assert_equals( act = error->http_status
                                        exp = `500` ).
    cl_abap_unit_assert=>assert_equals( act = error->previous
                                        exp = cause ).
    cl_abap_unit_assert=>assert_equals( act = error->route
                                        exp = cause->get_text( ) ).
  ENDMETHOD.
ENDCLASS.
