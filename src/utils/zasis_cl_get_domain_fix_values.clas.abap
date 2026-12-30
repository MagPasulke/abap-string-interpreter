CLASS zasis_cl_get_domain_fix_values DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.

    INTERFACES if_rap_query_provider.
    "! Initialize the internal table selection used for domain value help.
    METHODS constructor.
  PROTECTED SECTION.
  PRIVATE SECTION.
    DATA selection TYPE REF TO lcl_domain_selection.

    METHODS respond_empty
      IMPORTING
        response TYPE REF TO if_rap_query_response.

ENDCLASS.



CLASS zasis_cl_get_domain_fix_values IMPLEMENTATION.

  METHOD constructor.
    selection = NEW lcl_domain_selection( ).
  ENDMETHOD.

  METHOD if_rap_query_provider~select.

    DATA result TYPE lcl_domain_selection=>ty_rows.
    DATA domain_name TYPE lcl_domain_selection=>ty_row-domain_name.
    DATA(top)              = io_request->get_paging( )->get_page_size( ).
    DATA(skip)             = io_request->get_paging( )->get_offset( ).
    DATA(requested_fields) = io_request->get_requested_elements( ) ##NEEDED.
    DATA(sort_order)       = io_request->get_sort_elements( ) ##NEEDED.

    TRY.
        DATA(filter_ranges) = io_request->get_filter( )->get_as_ranges( ).

        READ TABLE filter_ranges WITH KEY name = 'DOMAIN_NAME'
               INTO DATA(domain_name_filter).

        IF sy-subrc <> 0.
          "domain name filter not provided : return empty result
          respond_empty( io_response ).
          RETURN.
        ENDIF.

        domain_name = domain_name_filter-range[ 1 ]-low.

        cl_abap_typedescr=>describe_by_name(
          EXPORTING  p_name         = domain_name
          RECEIVING p_descr_ref     = DATA(type_descr)
          EXCEPTIONS type_not_found = 1
                     OTHERS         = 2 ).

        IF sy-subrc <> 0.
          "domain/type does not exist : return empty result instead of dumping
          respond_empty( io_response ).
          RETURN.
        ENDIF.

        CAST cl_abap_elemdescr( type_descr )->get_ddic_fixed_values(
          EXPORTING
            p_langu        = sy-langu
          RECEIVING
            p_fixed_values = DATA(fixed_values)
          EXCEPTIONS
            not_found      = 1
            no_ddic_type   = 2
            OTHERS         = 3 ).

        IF sy-subrc > 0.
          "domain not found or not a DDIC type : return empty result
          respond_empty( io_response ).
          RETURN.
        ENDIF.

        LOOP AT fixed_values INTO DATA(fixed_value).
          APPEND VALUE #(
            domain_name = domain_name
            pos         = sy-tabix
            low         = fixed_value-low
            high        = fixed_value-high
            description = fixed_value-ddtext
          ) TO result.
        ENDLOOP.

        "page_size_unlimited is -1, but ABAP SQL rejects negative limits: UP TO 0 ROWS reads all rows
        DATA(max_index) = 0.
        IF top > 0.
          max_index = top + skip.
        ENDIF.

        selection->apply( EXPORTING domain_range = domain_name_filter-range
                                    max_index    = max_index
                          CHANGING  result       = result ).

        IF skip IS NOT INITIAL.
          DELETE result TO CONV i( skip ).
        ENDIF.

        io_response->set_total_number_of_records( lines( result ) ).
        IF top = 0.
          "explicit page size 0 requests no rows, only the count
          CLEAR result.
        ENDIF.
        IF io_request->is_data_requested( ).
          "RAP returns rows to the client even if it only requested the count
          io_response->set_data( result ).
        ENDIF.

      CATCH cx_rap_query_response_set_twic ##NO_HANDLER.
        "response already set : ignore
      CATCH cx_rap_query_filter_no_range cx_sy_move_cast_error.
        respond_empty( io_response ).
    ENDTRY.

  ENDMETHOD.


  METHOD respond_empty.

    DATA empty TYPE lcl_domain_selection=>ty_rows.
    TRY.
        response->set_total_number_of_records( 0 ).
        response->set_data( empty ).
      CATCH cx_rap_query_response_set_twic ##NO_HANDLER.
        "response already set : ignore
    ENDTRY.

  ENDMETHOD.
ENDCLASS.
