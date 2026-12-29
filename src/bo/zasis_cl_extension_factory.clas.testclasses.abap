CLASS ltcl_local_logic DEFINITION FINAL FOR TESTING.
  PUBLIC SECTION.
    INTERFACES zasis_if_customlogic.
ENDCLASS.

CLASS ltcl_local_logic IMPLEMENTATION.
  METHOD zasis_if_customlogic~execute.
    interpretation_result = string_to_be_interpretet.
  ENDMETHOD.
ENDCLASS.

CLASS ltcl_extension_factory DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    METHODS creates_named_logic FOR TESTING RAISING zasis_cx_exc.
    METHODS missing_producer_is_initial FOR TESTING RAISING zasis_cx_exc.
    METHODS incompatible_class_is_initial FOR TESTING RAISING zasis_cx_exc.
ENDCLASS.

CLASS ltcl_extension_factory IMPLEMENTATION.
  METHOD creates_named_logic.
    DATA(factory) = NEW zasis_cl_extension_factory( ).
    DATA(logic) = factory->zasis_if_extension_factory~create_customlogic( 'LTCL_LOCAL_LOGIC' ).
    cl_abap_unit_assert=>assert_bound( logic ).
    cl_abap_unit_assert=>assert_true( xsdbool( logic IS INSTANCE OF ltcl_local_logic ) ).
  ENDMETHOD.

  METHOD missing_producer_is_initial.
    DATA(factory) = NEW zasis_cl_extension_factory( ).
    DATA(producer) = factory->zasis_if_extension_factory~create_event_producer( 'ZASIS_CL_MISSING_PRODUCER' ).
    cl_abap_unit_assert=>assert_initial( producer ).
  ENDMETHOD.

  METHOD incompatible_class_is_initial.
    DATA(factory) = NEW zasis_cl_extension_factory( ).
    DATA(producer) = factory->zasis_if_extension_factory~create_event_producer( 'ZASIS_CL_EXTENSION_FACTORY' ).
    cl_abap_unit_assert=>assert_initial( producer ).
  ENDMETHOD.
ENDCLASS.
