CLASS ltcl_config_key_text DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    TYPES: BEGIN OF ty_row,
             configkey     TYPE zasis_config_key,
             configkeytext TYPE c LENGTH 60,
           END OF ty_row,
           ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA cut TYPE REF TO if_sadl_exit_calc_element_read.
    METHODS setup.
    METHODS maps_only_known_keys FOR TESTING RAISING cx_static_check.
    METHODS empty_input FOR TESTING RAISING cx_static_check.
    METHODS requested_fields FOR TESTING RAISING cx_static_check.
ENDCLASS.

CLASS ltcl_config_key_text IMPLEMENTATION.
  METHOD setup.
    cut = NEW zasis_cl_configkeytext( ).
  ENDMETHOD.

  METHOD maps_only_known_keys.
    DATA calculated TYPE ty_rows.
    DATA configkey TYPE zasis_config_key.
    DATA(descriptor) = CAST cl_abap_elemdescr( cl_abap_typedescr=>describe_by_data( configkey ) ).
    DATA(values) = descriptor->get_ddic_fixed_values( p_langu = sy-langu ).

    cut->calculate(
      EXPORTING it_original_data           = VALUE ty_rows( ( configkey = 'BULK_MAX' configkeytext = 'Old' )
                                                            ( configkey = 'UNKNOWN' ) )
                it_requested_calc_elements = VALUE #( ( `CONFIGKEYTEXT` ) )
      CHANGING  ct_calculated_data         = calculated ).

    cl_abap_unit_assert=>assert_equals(
      act = calculated
      exp = VALUE ty_rows( ( configkey = 'BULK_MAX' configkeytext = values[ low = 'BULK_MAX' ]-ddtext )
                           ( configkey = 'UNKNOWN' ) ) ).
  ENDMETHOD.

  METHOD empty_input.
    DATA(calculated) = VALUE ty_rows( ( configkey = 'BULK_MAX' ) ).
    cut->calculate( EXPORTING it_original_data           = VALUE ty_rows( )
                              it_requested_calc_elements = VALUE #( ( `CONFIGKEYTEXT` ) )
                    CHANGING  ct_calculated_data         = calculated ).
    cl_abap_unit_assert=>assert_initial( calculated ).
  ENDMETHOD.

  METHOD requested_fields.
    cut->get_calculation_info(
      EXPORTING iv_entity                  = 'ZASIS_C_CONFIG'
                it_requested_calc_elements = VALUE #( ( `CONFIGKEYTEXT` ) )
      IMPORTING et_requested_orig_elements = DATA(fields) ).
    cl_abap_unit_assert=>assert_initial( fields ).
  ENDMETHOD.
ENDCLASS.
