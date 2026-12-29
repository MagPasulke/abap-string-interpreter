"! Runs on SAP only: behavior pools are excluded from the transpiled Unit tests
CLASS ltcl_global_authorization DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.

  PRIVATE SECTION.
    TYPES ty_request TYPE STRUCTURE FOR PERMISSIONS REQUEST zasis_i_config.

    METHODS teardown.

    METHODS ruleset_auth_grants_nothing FOR TESTING.
    METHODS create_requires_01 FOR TESTING.
    METHODS update_requires_02 FOR TESTING.
    METHODS delete_requires_06 FOR TESTING.

    METHODS given_authorization
      IMPORTING
        object   TYPE string
        field    TYPE string
        activity TYPE string.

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
