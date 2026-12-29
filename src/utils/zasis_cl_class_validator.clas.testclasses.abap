CLASS ltcl_class_validator DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    METHODS accepts_implemented_interface FOR TESTING RAISING zasis_cx_exc.
    METHODS rejects_missing_interface FOR TESTING.
    METHODS rejects_unknown_class FOR TESTING.
ENDCLASS.

CLASS ltcl_class_validator IMPLEMENTATION.
  METHOD accepts_implemented_interface.
    zasis_cl_class_validator=>check_implements(
      class_name     = `Zasis_Cl_Extension_Factory`
      interface_name = `zasis_if_extension_factory` ).
  ENDMETHOD.

  METHOD rejects_missing_interface.
    TRY.
        zasis_cl_class_validator=>check_implements(
          class_name     = `zasis_cl_extension_factory`
          interface_name = `Zasis_If_Event_Producer` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>class_no_intf ).
        cl_abap_unit_assert=>assert_equals( act = exc->classname
                                            exp = 'ZASIS_CL_EXTENSION_FACTORY' ).
    ENDTRY.
  ENDMETHOD.

  METHOD rejects_unknown_class.
    TRY.
        zasis_cl_class_validator=>check_implements(
          class_name     = `Zasis_Cl_Missing_Producer`
          interface_name = `zasis_if_event_producer` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zasis_cx_exc INTO DATA(exc).
        cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                            exp = zasis_cx_exc=>class_not_exist ).
        cl_abap_unit_assert=>assert_equals( act = exc->classname
                                            exp = 'ZASIS_CL_MISSING_PRODUCER' ).
    ENDTRY.
  ENDMETHOD.
ENDCLASS.
