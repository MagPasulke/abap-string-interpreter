CLASS ltcl_auth_checker_stub DEFINITION FOR TESTING.
  PUBLIC SECTION.
    INTERFACES zasis_if_auth_checker.
ENDCLASS.

CLASS ltcl_auth_checker_stub IMPLEMENTATION.
  METHOD zasis_if_auth_checker~check_read.
  ENDMETHOD.
  METHOD zasis_if_auth_checker~check_execute.
  ENDMETHOD.
  METHOD zasis_if_auth_checker~check_create.
  ENDMETHOD.
  METHOD zasis_if_auth_checker~check_change.
  ENDMETHOD.
ENDCLASS.


CLASS ltcl_ruleset_factory DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    CLASS-DATA sql_environment TYPE REF TO if_osql_test_environment.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.

    METHODS unique_ruleset_is_loaded FOR TESTING RAISING zasis_cx_exc zasis_cx_no_auth.
    METHODS unknown_ruleset_raises FOR TESTING RAISING zasis_cx_no_auth.
    METHODS ambiguous_ruleset_raises FOR TESTING RAISING zasis_cx_no_auth.

    TYPES ty_headers TYPE STANDARD TABLE OF zasis_rulesethd WITH EMPTY KEY.
    TYPES ty_items   TYPE STANDARD TABLE OF zasis_rulesetitm WITH EMPTY KEY.

    METHODS given_headers IMPORTING headers TYPE ty_headers.
ENDCLASS.


CLASS ltcl_ruleset_factory IMPLEMENTATION.

  METHOD class_setup.
    sql_environment = cl_osql_test_environment=>create( VALUE #( ( 'ZASIS_RULESETHD' )
                                                                 ( 'ZASIS_RULESETITM' ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    sql_environment->destroy( ).
  ENDMETHOD.

  METHOD setup.
    sql_environment->clear_doubles( ).
    zasis_cl_ruleset_factory=>clear_cache( ).
  ENDMETHOD.

  METHOD given_headers.
    sql_environment->insert_test_data( headers ).
  ENDMETHOD.

  METHOD unique_ruleset_is_loaded.
    DATA(items) = VALUE ty_items( ( rulesetuuid = '00000000000000000000000000000001' interpretationitm = '0001' ) ).
    given_headers( VALUE #( ( rulesetuuid = '00000000000000000000000000000001' rulesetid = 'UNIQUE01' ) ) ).
    sql_environment->insert_test_data( items ).

    DATA(ruleset_ref) = zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid(
      ruleset_id   = 'UNIQUE01'
      auth_checker = NEW ltcl_auth_checker_stub( ) ).

    cl_abap_unit_assert=>assert_bound( ruleset_ref ).
    cl_abap_unit_assert=>assert_equals( act = ruleset_ref->header-rulesetid
                                        exp = 'UNIQUE01' ).
  ENDMETHOD.

  METHOD unknown_ruleset_raises.
    TRY.
        zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid(
          ruleset_id   = 'MISSING01'
          auth_checker = NEW ltcl_auth_checker_stub( ) ).
        cl_abap_unit_assert=>fail( msg = 'Expected zasis_cx_exc for unknown RuleSet' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>unknown_ruleset ).
    ENDTRY.
  ENDMETHOD.

  METHOD ambiguous_ruleset_raises.
    given_headers( VALUE #( ( rulesetuuid = '00000000000000000000000000000001' rulesetid = 'DUP01' )
                            ( rulesetuuid = '00000000000000000000000000000002' rulesetid = 'DUP01' ) ) ).

    TRY.
        zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid(
          ruleset_id   = 'DUP01'
          auth_checker = NEW ltcl_auth_checker_stub( ) ).
        cl_abap_unit_assert=>fail( msg = 'Expected zasis_cx_exc for ambiguous RuleSet' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>ambiguous_ruleset ).
    ENDTRY.
  ENDMETHOD.

ENDCLASS.
