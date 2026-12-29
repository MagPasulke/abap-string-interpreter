CLASS ltcl_status_text DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    TYPES: BEGIN OF ty_row,
             status     TYPE zasis_cat_stat,
             statustext TYPE c LENGTH 20,
           END OF ty_row,
           ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA cut TYPE REF TO if_sadl_exit_calc_element_read.
    METHODS setup.
    METHODS maps_statuses_in_input_order FOR TESTING RAISING cx_static_check.
    METHODS empty_input FOR TESTING RAISING cx_static_check.
    METHODS requested_fields FOR TESTING RAISING cx_static_check.
ENDCLASS.

CLASS ltcl_status_text IMPLEMENTATION.
  METHOD setup.
    cut = NEW zasis_cl_catstattext( ).
  ENDMETHOD.

  METHOD maps_statuses_in_input_order.
    DATA calculated TYPE ty_rows.
    DATA status TYPE zasis_cat_stat.
    DATA(descriptor) = CAST cl_abap_elemdescr( cl_abap_typedescr=>describe_by_data( status ) ).
    DATA(values) = descriptor->get_ddic_fixed_values( p_langu = sy-langu ).

    cut->calculate(
      EXPORTING it_original_data           = VALUE ty_rows( ( status = '2' statustext = 'Old' )
                                                            ( status = '?' )
                                                            ( status = '1' ) )
                it_requested_calc_elements = VALUE #( ( `STATUSTEXT` ) )
      CHANGING  ct_calculated_data         = calculated ).

    cl_abap_unit_assert=>assert_equals(
      act = calculated
      exp = VALUE ty_rows( ( status = '2' statustext = values[ low = '2' ]-ddtext )
                           ( status = '?' )
                           ( status = '1' statustext = values[ low = '1' ]-ddtext ) ) ).
  ENDMETHOD.

  METHOD empty_input.
    DATA(calculated) = VALUE ty_rows( ( status = '1' ) ).
    cut->calculate( EXPORTING it_original_data           = VALUE ty_rows( )
                              it_requested_calc_elements = VALUE #( ( `STATUSTEXT` ) )
                    CHANGING  ct_calculated_data         = calculated ).
    cl_abap_unit_assert=>assert_initial( calculated ).
  ENDMETHOD.

  METHOD requested_fields.
    cut->get_calculation_info(
      EXPORTING iv_entity                  = 'ZASIS_C_CUSTLOGCATALOG'
                it_requested_calc_elements = VALUE #( ( `STATUSTEXT` ) )
      IMPORTING et_requested_orig_elements = DATA(fields) ).
    cl_abap_unit_assert=>assert_initial( fields ).
  ENDMETHOD.
ENDCLASS.
