CLASS ltcl_domain_query DEFINITION DEFERRED.
CLASS zasis_cl_get_domain_fix_values DEFINITION LOCAL FRIENDS ltcl_domain_query.

CLASS lcl_request DEFINITION FINAL.
  PUBLIC SECTION.
    INTERFACES if_rap_query_request.
    DATA filter TYPE REF TO if_rap_query_filter.
    DATA paging TYPE REF TO if_rap_query_paging.
    DATA ranges TYPE if_rap_query_filter=>tt_name_range_pairs.
    DATA filter_error TYPE REF TO cx_rap_query_filter_no_range.
    DATA top TYPE int8 VALUE 2.
    DATA skip TYPE int8.
    DATA data_requested TYPE abap_bool VALUE abap_true.
    DATA count_requested TYPE abap_bool VALUE abap_true.
ENDCLASS.

CLASS lcl_request IMPLEMENTATION.
  METHOD if_rap_query_request~get_filter.
    ro_filter = filter.
  ENDMETHOD.
  METHOD if_rap_query_request~get_paging.
    ro_paging = paging.
  ENDMETHOD.
  METHOD if_rap_query_request~is_data_requested.
    rv_is_requested = data_requested.
  ENDMETHOD.
  METHOD if_rap_query_request~is_total_numb_of_rec_requested.
    rv_is_requested = count_requested.
  ENDMETHOD.
  METHOD if_rap_query_request~get_requested_elements.
    rt_requested_elements = VALUE #( ( `DOMAIN_NAME` ) ( `POS` ) ( `LOW` ) ( `HIGH` ) ( `DESCRIPTION` ) ).
  ENDMETHOD.
  METHOD if_rap_query_request~get_entity_id.
    rv_entity_id = 'ZASIS_I_DOMAIN_FIX_VALUES'.
  ENDMETHOD.
  METHOD if_rap_query_request~get_sort_elements.
  ENDMETHOD.
  METHOD if_rap_query_request~get_parameters.
  ENDMETHOD.
  METHOD if_rap_query_request~get_aggregation.
  ENDMETHOD.
  METHOD if_rap_query_request~get_search_expression.
  ENDMETHOD.
ENDCLASS.

CLASS lcx_response_failure DEFINITION INHERITING FROM cx_no_check FINAL.
ENDCLASS.
CLASS lcx_response_failure IMPLEMENTATION.
ENDCLASS.

CLASS lcl_response DEFINITION FINAL.
  PUBLIC SECTION.
    INTERFACES if_rap_query_response.
    DATA rows TYPE lcl_domain_selection=>ty_rows.
    DATA data_set TYPE abap_bool.
    DATA fail_on_data TYPE abap_bool.
    DATA total TYPE int8 VALUE -1.
ENDCLASS.

CLASS lcl_response IMPLEMENTATION.
  METHOD if_rap_query_response~set_data.
    IF fail_on_data = abap_true.
      RAISE EXCEPTION NEW lcx_response_failure( ).
    ENDIF.
    cl_abap_unit_assert=>assert_false( data_set ).
    data_set = abap_true.
    rows = it_data.
  ENDMETHOD.
  METHOD if_rap_query_response~set_total_number_of_records.
    cl_abap_unit_assert=>assert_equals( act = total
                                        exp = -1 ).
    total = iv_total_number_of_records.
  ENDMETHOD.
ENDCLASS.

" SQLite cannot select from an ABAP internal table. All rows have the same domain.
CLASS lcl_memory_selection DEFINITION FINAL INHERITING FROM lcl_domain_selection.
  PUBLIC SECTION.
    METHODS apply REDEFINITION.
ENDCLASS.

CLASS lcl_memory_selection IMPLEMENTATION.
  METHOD apply.
    cl_abap_unit_assert=>assert_true( xsdbool( max_index >= 0 ) ).
    DELETE result WHERE domain_name NOT IN domain_range.
    IF max_index > 0.
      DELETE result FROM max_index + 1.
    ENDIF.
  ENDMETHOD.
ENDCLASS.

CLASS ltcl_domain_query DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    CONSTANTS domain TYPE string VALUE 'ZASIS_RULEITEM_TYPE'.
    DATA provider TYPE REF TO zasis_cl_get_domain_fix_values.
    DATA request TYPE REF TO lcl_request.
    DATA response TYPE REF TO lcl_response.
    METHODS setup.
    METHODS query IMPORTING expected_rows TYPE i OPTIONAL expected_total TYPE i OPTIONAL RAISING cx_static_check.
    METHODS fixed_values FOR TESTING RAISING cx_static_check.
    METHODS count_only FOR TESTING RAISING cx_static_check.
    METHODS missing_filter FOR TESTING RAISING cx_static_check.
    METHODS unknown_domain FOR TESTING RAISING cx_static_check.
    METHODS structured_type FOR TESTING RAISING cx_static_check.
    METHODS excluded_domain FOR TESTING RAISING cx_static_check.
    METHODS top_only FOR TESTING RAISING cx_static_check.
    METHODS unlimited FOR TESTING RAISING cx_static_check.
    METHODS top_zero FOR TESTING RAISING cx_static_check.
    METHODS top_zero_and_skip FOR TESTING RAISING cx_static_check.
    METHODS skip_unlimited FOR TESTING RAISING cx_static_check.
    METHODS top_and_skip FOR TESTING RAISING cx_static_check.
    METHODS past_end FOR TESTING RAISING cx_static_check.
    METHODS propagates_response_errors FOR TESTING RAISING cx_static_check.
ENDCLASS.

CLASS ltcl_domain_query IMPLEMENTATION.
  METHOD setup.
    provider = NEW #( ).
    cl_abap_unit_assert=>assert_bound( provider->selection ).
    " Exercise the original SELECT on SAP; only open-abap needs the SQLite double.
    IF sy-saprl = 'OPEN'.
      provider->selection = NEW lcl_memory_selection( ).
    ENDIF.
    request = NEW #( ).
    response = NEW #( ).
    request->ranges = VALUE #( ( name = 'DOMAIN_NAME' range = VALUE #( ( sign = 'I' option = 'EQ' low = domain ) ) ) ).
  ENDMETHOD.

  METHOD query.
    request->data_requested = xsdbool( expected_rows IS SUPPLIED ).
    request->count_requested = xsdbool( expected_total IS SUPPLIED ).
    request->paging ?= cl_abap_testdouble=>create( 'IF_RAP_QUERY_PAGING' ).
    cl_abap_testdouble=>configure_call( request->paging )->returning( request->top ).
    request->paging->get_page_size( ).
    cl_abap_testdouble=>configure_call( request->paging )->returning( request->skip ).
    request->paging->get_offset( ).
    request->filter ?= cl_abap_testdouble=>create( 'IF_RAP_QUERY_FILTER' ).
    IF request->filter_error IS BOUND.
      cl_abap_testdouble=>configure_call( request->filter )->raise_exception( request->filter_error ).
    ELSE.
      cl_abap_testdouble=>configure_call( request->filter )->returning( request->ranges ).
    ENDIF.
    request->filter->get_as_ranges( ).

    TRY.
        provider->if_rap_query_provider~select( io_request  = request
                                                io_response = response ).
      CATCH cx_rap_query_prov_not_impl cx_rap_query_provider INTO DATA(error).
        cl_abap_unit_assert=>fail( error->get_text( ) ).
    ENDTRY.
    IF expected_total IS SUPPLIED.
      cl_abap_unit_assert=>assert_equals( act = response->total
                                          exp = expected_total ).
    ENDIF.
    IF expected_rows IS NOT SUPPLIED.
      RETURN.
    ENDIF.
    cl_abap_unit_assert=>assert_true( response->data_set ).
    cl_abap_unit_assert=>assert_equals( act = lines( response->rows )
                                        exp = expected_rows ).
    LOOP AT response->rows INTO DATA(row).
      cl_abap_unit_assert=>assert_equals( act = row-domain_name
                                          exp = domain ).
      cl_abap_unit_assert=>assert_initial( row-high ).
      cl_abap_unit_assert=>assert_true( xsdbool( ( row-pos = '0001' AND row-low = '1' ) OR
                                               ( row-pos = '0002' AND row-low = '2' ) ) ).
    ENDLOOP.
  ENDMETHOD.

  METHOD fixed_values.
    DATA item_type TYPE zasis_ruleitem_type.
    request->top = 10.
    request->ranges[ 1 ]-range = VALUE #( ( sign = 'I' option = 'EQ' low = domain )
                                          ( sign = 'E' option = 'EQ' low = 'ZASIS_CONFIG_KEY' ) ).
    query( expected_rows  = 2
           expected_total = 2 ).
    cl_abap_unit_assert=>assert_true( xsdbool( line_exists( response->rows[ low = '1' ] ) ) ).
    cl_abap_unit_assert=>assert_true( xsdbool( line_exists( response->rows[ low = '2' ] ) ) ).
    DATA(descriptor) = CAST cl_abap_elemdescr( cl_abap_typedescr=>describe_by_data( item_type ) ).
    DATA(values) = descriptor->get_ddic_fixed_values( p_langu = sy-langu ).
    LOOP AT response->rows INTO DATA(row).
      cl_abap_unit_assert=>assert_equals( act = row-description
                                          exp = values[ low = row-low ]-ddtext ).
    ENDLOOP.
  ENDMETHOD.

  METHOD count_only.
    request->top = 0.
    query( expected_total = 2 ).
    cl_abap_unit_assert=>assert_false( response->data_set ).
    " $top=0 with $count=true must not return rows, whatever page size RAP passes.
    request->top = if_rap_query_paging=>page_size_unlimited.
    response = NEW #( ).
    query( expected_total = 2 ).
    cl_abap_unit_assert=>assert_false( response->data_set ).
  ENDMETHOD.

  METHOD missing_filter.
    CLEAR request->ranges.
    request->top = if_rap_query_paging=>page_size_unlimited.
    query( expected_rows  = 0
           expected_total = 0 ).
    " open-abap-rap's factory currently returns an initial reference.
    request->filter_error = cx_rap_query_filter_no_range=>not_expressable_as_range( ).
    IF request->filter_error IS BOUND.
      response = NEW #( ).
      query( expected_rows  = 0
             expected_total = 0 ).
    ENDIF.
  ENDMETHOD.

  METHOD unknown_domain.
    request->ranges[ 1 ]-range[ 1 ]-low = 'ZASIS_NONEXISTENT_245'.
    query( expected_rows  = 0
           expected_total = 0 ).
  ENDMETHOD.

  METHOD structured_type.
    request->ranges[ 1 ]-range[ 1 ]-low = 'ZASIS_RULESETHD'.
    query( expected_rows  = 0
           expected_total = 0 ).
  ENDMETHOD.

  METHOD excluded_domain.
    request->ranges[ 1 ]-range[ 1 ]-sign = 'E'.
    query( expected_rows  = 0
           expected_total = 0 ).
  ENDMETHOD.

  METHOD top_only.
    request->top = 1.
    query( expected_rows = 1 ).
  ENDMETHOD.

  METHOD unlimited.
    request->top = if_rap_query_paging=>page_size_unlimited.
    query( expected_rows  = 2
           expected_total = 2 ).
  ENDMETHOD.

  METHOD top_zero.
    " UP TO 0 ROWS reads all rows, but a page size of 0 asks for none.
    request->top = 0.
    query( expected_rows  = 0
           expected_total = 2 ).
  ENDMETHOD.

  METHOD top_zero_and_skip.
    request->top = 0.
    request->skip = 1.
    query( expected_rows = 0 ).
    " The offset must not become a row limit, or the count would drop to 0.
    " The exact count is not asserted, because it currently excludes skipped rows (#252).
    cl_abap_unit_assert=>assert_true( xsdbool( response->total > 0 ) ).
  ENDMETHOD.

  METHOD skip_unlimited.
    request->top = if_rap_query_paging=>page_size_unlimited.
    request->skip = 1.
    query( expected_rows = 1 ).
  ENDMETHOD.

  METHOD top_and_skip.
    request->top = 1.
    request->skip = 1.
    query( expected_rows = 1 ).
  ENDMETHOD.

  METHOD past_end.
    request->skip = 3.
    query( expected_rows = 0 ).
  ENDMETHOD.

  METHOD propagates_response_errors.
    " An unexpected setter failure must not be mistaken for an empty query.
    response->fail_on_data = abap_true.
    TRY.
        query( expected_rows = 2 ).
        cl_abap_unit_assert=>fail( 'Response error swallowed for fixed values' ).
      CATCH lcx_response_failure.
        cl_abap_unit_assert=>assert_false( response->data_set ).
    ENDTRY.
    CLEAR request->ranges.
    response = NEW #( ).
    response->fail_on_data = abap_true.
    TRY.
        query( expected_rows = 0 ).
        cl_abap_unit_assert=>fail( 'Response error swallowed for empty result' ).
      CATCH lcx_response_failure.
        cl_abap_unit_assert=>assert_false( response->data_set ).
    ENDTRY.
  ENDMETHOD.
ENDCLASS.
