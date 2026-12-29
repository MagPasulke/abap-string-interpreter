" Runs on SAP only: behavior pools are excluded from the transpiled Unit tests

"! Tests the global authorization of the behavior pool
CLASS ltcl_global_authorization DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    TYPES ty_request TYPE STRUCTURE FOR PERMISSIONS REQUEST zasis_i_config.

    METHODS teardown.

    METHODS ruleset_auth_grants_nothing FOR TESTING RAISING cx_static_check.
    METHODS create_requires_01 FOR TESTING RAISING cx_static_check.
    METHODS update_requires_02 FOR TESTING RAISING cx_static_check.
    METHODS delete_requires_06 FOR TESTING RAISING cx_static_check.

    METHODS given_authorization
      IMPORTING
        object   TYPE string
        field    TYPE string
        activity TYPE string
      RAISING
        cx_static_check.

    METHODS assert_allowed
      IMPORTING
        create TYPE abap_bool DEFAULT abap_false
        update TYPE abap_bool DEFAULT abap_false
        delete TYPE abap_bool DEFAULT abap_false.
ENDCLASS.

CLASS ltcl_global_authorization IMPLEMENTATION.

  METHOD teardown.
    ROLLBACK ENTITIES.
    cl_aunit_authority_check=>get_controller( )->reset( ).
  ENDMETHOD.

  METHOD given_authorization.
    DATA(role) = VALUE cl_aunit_auth_check_types_def=>role_auth_objects(
      ( object = object authorizations = VALUE #( ( VALUE #(
        ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = activity ) ) )
        ( fieldname = field fieldvalues = VALUE #( ( lower_value = '*' ) ) ) ) ) ) ) ).
    cl_aunit_authority_check=>get_controller( )->restrict_authorizations_to(
      cl_aunit_authority_check=>create_auth_object_set( VALUE #( ( role_authorizations = role ) ) ) ).
  ENDMETHOD.

  METHOD assert_allowed.
    DATA request TYPE ty_request.
    request-%create = if_abap_behv=>mk-on.
    request-%update = if_abap_behv=>mk-on.
    request-%delete = if_abap_behv=>mk-on.

    GET PERMISSIONS ONLY GLOBAL AUTHORIZATION ENTITY zasis_i_config
      REQUEST request
      RESULT DATA(permissions).

    cl_abap_unit_assert=>assert_equals(
      act = xsdbool( permissions-global-%create <> if_abap_behv=>perm-o-unauthorized )
      exp = create
      msg = 'Create' ).
    cl_abap_unit_assert=>assert_equals(
      act = xsdbool( permissions-global-%update <> if_abap_behv=>perm-o-unauthorized )
      exp = update
      msg = 'Update' ).
    cl_abap_unit_assert=>assert_equals(
      act = xsdbool( permissions-global-%delete <> if_abap_behv=>perm-o-unauthorized )
      exp = delete
      msg = 'Delete' ).
  ENDMETHOD.

  METHOD ruleset_auth_grants_nothing.
    given_authorization( object   = `ZASIS_GRL`
                         field    = `ZASIS_RULE`
                         activity = `*` ).
    assert_allowed( ).
  ENDMETHOD.

  METHOD create_requires_01.
    given_authorization( object   = `ZASIS_CFG`
                         field    = `ZASIS_CKEY`
                         activity = `01` ).
    assert_allowed( create = abap_true ).
  ENDMETHOD.

  METHOD update_requires_02.
    given_authorization( object   = `ZASIS_CFG`
                         field    = `ZASIS_CKEY`
                         activity = `02` ).
    assert_allowed( update = abap_true ).
  ENDMETHOD.

  METHOD delete_requires_06.
    given_authorization( object   = `ZASIS_CFG`
                         field    = `ZASIS_CKEY`
                         activity = `06` ).
    assert_allowed( delete = abap_true ).
  ENDMETHOD.

ENDCLASS.


"! Tests the access control ZASIS_AC_CONFIG
CLASS ltcl_display_authorization DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    CLASS-DATA environment TYPE REF TO if_cds_test_environment.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.

    METHODS ruleset_auth_shows_nothing FOR TESTING.
    METHODS shows_only_authorized_key FOR TESTING.
    METHODS display_requires_03 FOR TESTING.

    METHODS given_authorization
      IMPORTING
        object   TYPE string
        field    TYPE string
        value    TYPE string
        activity TYPE string.

    METHODS assert_visible_keys
      IMPORTING
        exp TYPE string_table.
ENDCLASS.

CLASS ltcl_display_authorization IMPLEMENTATION.

  METHOD class_setup.
    environment = cl_cds_test_environment=>create( i_for_entity = 'ZASIS_I_CONFIG' ).
  ENDMETHOD.

  METHOD class_teardown.
    environment->destroy( ).
  ENDMETHOD.

  METHOD setup.
    DATA config_rows TYPE STANDARD TABLE OF zasis_config WITH EMPTY KEY.
    environment->clear_doubles( ).
    environment->get_access_control_double( )->disable_access_control( ).
    config_rows = VALUE #( ( client = sy-mandt config_key = 'BULK_MAX' )
                           ( client = sy-mandt config_key = 'OTHER' ) ).
    environment->insert_test_data( config_rows ).
  ENDMETHOD.

  METHOD given_authorization.
    DATA(authorizations) = cl_cds_test_data=>create_access_control_data( VALUE #(
      ( object = object authorizations = VALUE #( ( VALUE #(
        ( fieldname = 'ACTVT' fieldvalues = VALUE #( ( lower_value = activity ) ) )
        ( fieldname = field fieldvalues = VALUE #( ( lower_value = value ) ) ) ) ) ) ) ) ).
    environment->get_access_control_double( )->enable_access_control( authorizations ).
  ENDMETHOD.

  METHOD assert_visible_keys.
    SELECT configkey FROM zasis_i_config ORDER BY configkey INTO TABLE @DATA(configs).
    IF sy-subrc <> 0.
      CLEAR configs.
    ENDIF.
    cl_abap_unit_assert=>assert_equals( act = VALUE string_table( FOR config IN configs ( |{ config-configkey }| ) )
                                        exp = exp ).
  ENDMETHOD.

  METHOD ruleset_auth_shows_nothing.
    given_authorization( object   = `ZASIS_GRL`
                         field    = `ZASIS_RULE`
                         value    = `*`
                         activity = `*` ).
    assert_visible_keys( VALUE #( ) ).
  ENDMETHOD.

  METHOD shows_only_authorized_key.
    given_authorization( object   = `ZASIS_CFG`
                         field    = `ZASIS_CKEY`
                         value    = `BULK_MAX`
                         activity = `03` ).
    assert_visible_keys( VALUE #( ( `BULK_MAX` ) ) ).
  ENDMETHOD.

  METHOD display_requires_03.
    given_authorization( object   = `ZASIS_CFG`
                         field    = `ZASIS_CKEY`
                         value    = `*`
                         activity = `02` ).
    assert_visible_keys( VALUE #( ) ).
  ENDMETHOD.

ENDCLASS.
