CLASS ltcl_export_url DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    TYPES: BEGIN OF ty_row,
             rulesetid TYPE zasis_ruleset_id,
             exporturl TYPE string,
           END OF ty_row,
           ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.
    DATA cut TYPE REF TO if_sadl_exit_calc_element_read.
    METHODS setup.
    METHODS requests_ruleset_id FOR TESTING RAISING cx_static_check.
    METHODS ignores_other_entity FOR TESTING RAISING cx_static_check.
    METHODS ignores_other_element FOR TESTING RAISING cx_static_check.
    METHODS builds_urls_in_input_order FOR TESTING RAISING cx_static_check.
    METHODS empty_input FOR TESTING RAISING cx_static_check.
    METHODS skips_missing_components FOR TESTING RAISING cx_static_check.
ENDCLASS.

CLASS ltcl_export_url IMPLEMENTATION.
  METHOD setup.
    cut = NEW zasis_cl_calc_export_url( ).
  ENDMETHOD.

  METHOD requests_ruleset_id.
    cut->get_calculation_info(
      EXPORTING iv_entity                  = 'ZASIS_C_RULESET'
                it_requested_calc_elements = VALUE #( ( `EXPORTURL` ) ( `OTHER` ) )
      IMPORTING et_requested_orig_elements = DATA(fields) ).

    cl_abap_unit_assert=>assert_equals( act = lines( fields )
                                        exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = fields[ 1 ]
                                        exp = `RULESETID` ).
  ENDMETHOD.

  METHOD ignores_other_entity.
    cut->get_calculation_info(
      EXPORTING iv_entity                  = 'ZASIS_C_RULESETITEM'
                it_requested_calc_elements = VALUE #( ( `EXPORTURL` ) )
      IMPORTING et_requested_orig_elements = DATA(fields) ).
    cl_abap_unit_assert=>assert_initial( fields ).
  ENDMETHOD.

  METHOD ignores_other_element.
    cut->get_calculation_info(
      EXPORTING iv_entity                  = 'ZASIS_C_RULESET'
                it_requested_calc_elements = VALUE #( ( `OTHER` ) )
      IMPORTING et_requested_orig_elements = DATA(fields) ).
    cl_abap_unit_assert=>assert_initial( fields ).
  ENDMETHOD.

  METHOD builds_urls_in_input_order.
    DATA calculated TYPE ty_rows.
    cut->calculate(
      EXPORTING it_original_data           = VALUE ty_rows( ( rulesetid = 'ScanB' ) ( rulesetid = 'A-01' ) )
                it_requested_calc_elements = VALUE #( ( `EXPORTURL` ) )
      CHANGING  ct_calculated_data         = calculated ).

    cl_abap_unit_assert=>assert_equals(
      act = calculated
      exp = VALUE ty_rows( ( rulesetid = 'ScanB' exporturl = `/sap/bc/http/sap/zasis_ext_api_cld/ruleSetExport/ScanB` )
                           ( rulesetid = 'A-01' exporturl = `/sap/bc/http/sap/zasis_ext_api_cld/ruleSetExport/A-01` ) ) ).
  ENDMETHOD.

  METHOD empty_input.
    DATA(calculated) = VALUE ty_rows( ( rulesetid = 'Old' ) ).
    cut->calculate(
      EXPORTING it_original_data           = VALUE ty_rows( )
                it_requested_calc_elements = VALUE #( ( `EXPORTURL` ) )
      CHANGING  ct_calculated_data         = calculated ).
    cl_abap_unit_assert=>assert_initial( calculated ).
  ENDMETHOD.

  METHOD skips_missing_components.
    TYPES: BEGIN OF ty_url,
             exporturl TYPE string,
           END OF ty_url,
           BEGIN OF ty_id,
             rulesetid TYPE zasis_ruleset_id,
           END OF ty_id.
    DATA urls TYPE STANDARD TABLE OF ty_url WITH EMPTY KEY.
    DATA ids TYPE STANDARD TABLE OF ty_id WITH EMPTY KEY.
    DATA(rows) = VALUE ty_rows( ( rulesetid = 'ScanB' exporturl = `unchanged` ) ).

    cut->calculate( EXPORTING it_original_data           = rows
                              it_requested_calc_elements = VALUE #( ( `EXPORTURL` ) )
                    CHANGING  ct_calculated_data         = urls ).
    cl_abap_unit_assert=>assert_equals( act = urls[ 1 ]-exporturl
                                        exp = `unchanged` ).
    cut->calculate( EXPORTING it_original_data           = rows
                              it_requested_calc_elements = VALUE #( )
                    CHANGING  ct_calculated_data         = ids ).
    cl_abap_unit_assert=>assert_equals( act = ids[ 1 ]-rulesetid
                                        exp = 'ScanB' ).
  ENDMETHOD.
ENDCLASS.
