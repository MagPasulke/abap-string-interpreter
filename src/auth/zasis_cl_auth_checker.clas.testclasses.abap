CLASS ltcl_auth_checker DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA checker TYPE REF TO zasis_if_auth_checker.
    METHODS setup.
    METHODS teardown.
    METHODS create_requires_01_for_id FOR TESTING RAISING zasis_cx_no_auth.
    METHODS change_requires_02_for_id FOR TESTING RAISING zasis_cx_no_auth.
    METHODS read_requires_03_for_id FOR TESTING RAISING zasis_cx_no_auth.
    METHODS execute_requires_16_for_id FOR TESTING RAISING zasis_cx_no_auth.
    METHODS activity_allowed_for_any_id FOR TESTING.
    METHODS activity_denied_without_auth FOR TESTING.
    METHODS config_activity_is_separate FOR TESTING.
ENDCLASS.

CLASS ltcl_auth_checker IMPLEMENTATION.
  METHOD setup.
    checker = NEW zasis_cl_auth_checker( ).
    DATA(role) = VALUE cl_aunit_auth_check_types_def=>role_auth_objects(
      ( object = 'ZASIS_GRL' authorizations = VALUE #(
        ( VALUE #( ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = '01' ) ) )
                   ( fieldname = 'ZASIS_RULE' fieldvalues = VALUE #( ( lower_value = 'CREATE_ONLY' ) ) ) ) )
        ( VALUE #( ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = '02' ) ) )
                   ( fieldname = 'ZASIS_RULE' fieldvalues = VALUE #( ( lower_value = 'CHANGE_ONLY' ) ) ) ) )
        ( VALUE #( ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = '03' ) ) )
                   ( fieldname = 'ZASIS_RULE' fieldvalues = VALUE #( ( lower_value = 'READ_ONLY' ) ) ) ) )
        ( VALUE #( ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = '16' ) ) )
                   ( fieldname = 'ZASIS_RULE' fieldvalues = VALUE #( ( lower_value = 'EXECUTE_ONLY' ) ) ) ) ) ) )
      ( object = 'ZASIS_CFG' authorizations = VALUE #(
        ( VALUE #( ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = '06' ) ) )
                   ( fieldname = 'ZASIS_CKEY' fieldvalues = VALUE #( ( lower_value = 'BULK_MAX' ) ) ) ) ) ) ) ).
    cl_aunit_authority_check=>get_controller( )->restrict_authorizations_to(
      cl_aunit_authority_check=>create_auth_object_set( VALUE #( ( role_authorizations = role ) ) ) ).
  ENDMETHOD.

  METHOD teardown.
    cl_aunit_authority_check=>get_controller( )->reset( ).
  ENDMETHOD.

  METHOD create_requires_01_for_id.
    checker->check_create( 'CREATE_ONLY' ).
    TRY.
        checker->check_create( 'CHANGE_ONLY' ).
        cl_abap_unit_assert=>fail( msg = 'Change authorization must not grant create' ).
      CATCH zasis_cx_no_auth.
        RETURN.
    ENDTRY.
  ENDMETHOD.

  METHOD change_requires_02_for_id.
    checker->check_change( 'CHANGE_ONLY' ).
    TRY.
        checker->check_change( 'CREATE_ONLY' ).
        cl_abap_unit_assert=>fail( msg = 'Create authorization must not grant change' ).
      CATCH zasis_cx_no_auth.
        RETURN.
    ENDTRY.
  ENDMETHOD.

  METHOD read_requires_03_for_id.
    checker->check_read( 'READ_ONLY' ).
    TRY.
        checker->check_read( 'EXECUTE_ONLY' ).
        cl_abap_unit_assert=>fail( msg = 'Execute authorization must not grant read' ).
      CATCH zasis_cx_no_auth.
        RETURN.
    ENDTRY.
  ENDMETHOD.

  METHOD execute_requires_16_for_id.
    checker->check_execute( 'EXECUTE_ONLY' ).
    TRY.
        checker->check_execute( 'READ_ONLY' ).
        cl_abap_unit_assert=>fail( msg = 'Read authorization must not grant execute' ).
      CATCH zasis_cx_no_auth.
        RETURN.
    ENDTRY.
  ENDMETHOD.

  METHOD activity_allowed_for_any_id.
    cl_abap_unit_assert=>assert_true( zasis_cl_auth_checker=>is_activity_allowed( '01' ) ).
    cl_abap_unit_assert=>assert_true( zasis_cl_auth_checker=>is_activity_allowed( '02' ) ).
  ENDMETHOD.

  METHOD activity_denied_without_auth.
    cl_abap_unit_assert=>assert_false( zasis_cl_auth_checker=>is_activity_allowed( '06' ) ).
  ENDMETHOD.

  METHOD config_activity_is_separate.
    cl_abap_unit_assert=>assert_true( zasis_cl_auth_checker=>is_config_activity_allowed( '06' ) ).
    cl_abap_unit_assert=>assert_false( zasis_cl_auth_checker=>is_config_activity_allowed( '01' ) ).
    cl_abap_unit_assert=>assert_false( zasis_cl_auth_checker=>is_config_activity_allowed( '02' ) ).
  ENDMETHOD.
ENDCLASS.
