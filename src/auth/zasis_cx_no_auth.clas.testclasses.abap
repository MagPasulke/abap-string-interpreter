*"* use this source file for your ABAP unit test classes

CLASS ltcl_no_auth DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    METHODS default_textid FOR TESTING.
    METHODS explicit_textid FOR TESTING.
    METHODS keeps_previous FOR TESTING.
ENDCLASS.


CLASS ltcl_no_auth IMPLEMENTATION.

  METHOD default_textid.
    DATA(exc) = NEW zasis_cx_no_auth( ).

    cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                        exp = if_t100_message=>default_textid ).
  ENDMETHOD.

  METHOD explicit_textid.
    DATA(exc) = NEW zasis_cx_no_auth( textid = zasis_cx_exc=>unknown_ruleset ).

    cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                        exp = zasis_cx_exc=>unknown_ruleset ).
  ENDMETHOD.

  METHOD keeps_previous.
    DATA(cause) = NEW zasis_cx_exc( ).

    DATA(exc) = NEW zasis_cx_no_auth( previous = cause ).

    cl_abap_unit_assert=>assert_equals( act = exc->previous
                                        exp = cause ).
  ENDMETHOD.

ENDCLASS.
