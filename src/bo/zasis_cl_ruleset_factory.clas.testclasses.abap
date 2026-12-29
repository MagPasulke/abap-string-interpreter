CLASS ltcl_auth_checker_stub DEFINITION FOR TESTING.
  PUBLIC SECTION.
    INTERFACES zasis_if_auth_checker.
    DATA deny_read TYPE abap_bool.
ENDCLASS.

CLASS ltcl_auth_checker_stub IMPLEMENTATION.
  METHOD zasis_if_auth_checker~check_read.
    IF deny_read = abap_true.
      RAISE EXCEPTION NEW zasis_cx_no_auth( ).
    ENDIF.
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

    METHODS teardown.
    METHODS denied_read_raises FOR TESTING RAISING cx_static_check.
    METHODS uses_default_auth_checker FOR TESTING RAISING cx_static_check.
    METHODS items_are_sorted FOR TESTING RAISING zasis_cx_exc zasis_cx_no_auth.
    METHODS header_without_items_raises FOR TESTING RAISING zasis_cx_no_auth.
    METHODS second_read_uses_cache FOR TESTING RAISING zasis_cx_exc zasis_cx_no_auth.
    METHODS cleared_cache_reads_again FOR TESTING RAISING zasis_cx_exc zasis_cx_no_auth.
    METHODS invalidate_only_matching_id FOR TESTING RAISING zasis_cx_exc zasis_cx_no_auth.

    TYPES ty_headers TYPE STANDARD TABLE OF zasis_rulesethd WITH EMPTY KEY.
    TYPES ty_items   TYPE STANDARD TABLE OF zasis_rulesetitm WITH EMPTY KEY.

    METHODS given_headers IMPORTING headers TYPE ty_headers.
    METHODS given_ruleset.
    METHODS load
      IMPORTING
        ruleset_id         TYPE zasis_ruleset_id DEFAULT 'CACHE01'
      RETURNING
        VALUE(ruleset_ref) TYPE REF TO zasis_if_ruleset
      RAISING
        zasis_cx_exc
        zasis_cx_no_auth.
ENDCLASS.


CLASS ltcl_ruleset_factory IMPLEMENTATION.

  METHOD class_setup.
    sql_environment = cl_osql_test_environment=>create( VALUE #( ( 'ZASIS_RULESETHD' )
                                                                 ( 'ZASIS_RULESETITM' ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    zasis_cl_ruleset_factory=>clear_cache( ).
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
        cl_abap_unit_assert=>assert_equals( act = exc->http_status
                                            exp = '500' ).
    ENDTRY.
  ENDMETHOD.

  METHOD given_ruleset.
    DATA(items) = VALUE ty_items( ( rulesetuuid = '00000000000000000000000000000001' interpretationitm = '00000000000000000000000000000002' )
                                  ( rulesetuuid = '00000000000000000000000000000001' interpretationitm = '00000000000000000000000000000001' ) ).
    given_headers( VALUE #( ( rulesetuuid = '00000000000000000000000000000001' rulesetid = 'CACHE01' ) ) ).
    sql_environment->insert_test_data( items ).
  ENDMETHOD.

  METHOD load.
    ruleset_ref = zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid(
      ruleset_id   = ruleset_id
      auth_checker = NEW ltcl_auth_checker_stub( ) ).
  ENDMETHOD.

  METHOD denied_read_raises.
    DATA(checker) = NEW ltcl_auth_checker_stub( ).
    checker->deny_read = abap_true.
    given_ruleset( ).
    " A cache hit must still require read authorization
    load( ).

    TRY.
        zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid( ruleset_id   = 'CACHE01'
                                                            auth_checker = checker ).
        cl_abap_unit_assert=>fail( msg = 'Expected zasis_cx_no_auth' ).
      CATCH zasis_cx_no_auth ##NO_HANDLER.
        " expected
    ENDTRY.
  ENDMETHOD.

  METHOD teardown.
    cl_aunit_authority_check=>get_controller( )->reset( ).
    zasis_cl_ruleset_factory=>clear_cache( ).
  ENDMETHOD.

  METHOD uses_default_auth_checker.
    DATA(role) = VALUE cl_aunit_auth_check_types_def=>role_auth_objects(
      ( object = 'ZASIS_GRL' authorizations = VALUE #( ( VALUE #(
        ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = '03' ) ) )
        ( fieldname = 'ZASIS_RULE' fieldvalues = VALUE #( ( lower_value = 'CACHE01' ) ) ) ) ) ) ) ).
    cl_aunit_authority_check=>get_controller( )->restrict_authorizations_to(
      cl_aunit_authority_check=>create_auth_object_set( VALUE #( ( role_authorizations = role ) ) ) ).
    given_ruleset( ).
    DATA(allowed) = zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid( 'CACHE01' ).
    cl_abap_unit_assert=>assert_equals( act = allowed->header-rulesetid
                                        exp = 'CACHE01' ).

    TRY.
        zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid( 'MISSING01' ).
        cl_abap_unit_assert=>fail( msg = 'Expected authorization failure before database lookup' ).
      CATCH zasis_cx_no_auth.
        RETURN.
    ENDTRY.
  ENDMETHOD.

  METHOD items_are_sorted.
    given_ruleset( ).

    DATA(ruleset_ref) = load( ).

    cl_abap_unit_assert=>assert_equals( act = ruleset_ref->items[ 1 ]-interpretationitm
                                        exp = '00000000000000000000000000000001' ).
    cl_abap_unit_assert=>assert_equals( act = ruleset_ref->items[ 2 ]-interpretationitm
                                        exp = '00000000000000000000000000000002' ).
  ENDMETHOD.

  METHOD header_without_items_raises.
    given_headers( VALUE #( ( rulesetuuid = '00000000000000000000000000000001' rulesetid = 'CACHE01' ) ) ).

    TRY.
        load( ).
        cl_abap_unit_assert=>fail( msg = 'Expected zasis_cx_exc for a RuleSet without items' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>unknown_ruleset ).
    ENDTRY.
  ENDMETHOD.

  METHOD second_read_uses_cache.
    given_ruleset( ).
    DATA(first) = load( ).
    sql_environment->clear_doubles( ).

    DATA(second) = load( ).

    cl_abap_unit_assert=>assert_equals( act = second
                                        exp = first ).
  ENDMETHOD.

  METHOD invalidate_only_matching_id.
    given_ruleset( ).
    given_headers( VALUE #( ( rulesetuuid = '00000000000000000000000000000002' rulesetid = 'CACHE02' ) ) ).
    DATA(items) = VALUE ty_items( ( rulesetuuid = '00000000000000000000000000000002' interpretationitm = '0002' ) ).
    sql_environment->insert_test_data( items ).
    DATA(first) = load( 'CACHE01' ).
    DATA(second) = load( 'CACHE02' ).
    sql_environment->clear_doubles( ).

    zasis_cl_ruleset_factory=>invalidate( 'UNKNOWN' ).
    cl_abap_unit_assert=>assert_equals( act = load( 'CACHE01' )
                                        exp = first ).
    cl_abap_unit_assert=>assert_equals( act = load( 'CACHE02' )
                                        exp = second ).

    given_headers( VALUE #( ( rulesetuuid = '00000000000000000000000000000003' rulesetid = 'CACHE01' ) ) ).
    items = VALUE #( ( rulesetuuid = '00000000000000000000000000000003' interpretationitm = '0003' ) ).
    sql_environment->insert_test_data( items ).
    zasis_cl_ruleset_factory=>invalidate( 'CACHE01' ).
    DATA(reloaded) = load( 'CACHE01' ).
    cl_abap_unit_assert=>assert_equals( act = reloaded->header-rulesetuuid
                                        exp = '00000000000000000000000000000003' ).
    cl_abap_unit_assert=>assert_equals( act = load( 'CACHE02' )
                                        exp = second ).
  ENDMETHOD.

  METHOD cleared_cache_reads_again.
    given_ruleset( ).
    load( ).
    sql_environment->clear_doubles( ).

    zasis_cl_ruleset_factory=>clear_cache( ).

    TRY.
        load( ).
        cl_abap_unit_assert=>fail( msg = 'Expected zasis_cx_exc after clearing the cache' ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>unknown_ruleset ).
    ENDTRY.
  ENDMETHOD.

ENDCLASS.
