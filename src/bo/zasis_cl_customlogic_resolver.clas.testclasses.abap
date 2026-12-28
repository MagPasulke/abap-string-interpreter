CLASS ltcl_default_factory DEFINITION DEFERRED.
CLASS zasis_cl_customlogic_resolver DEFINITION LOCAL FRIENDS ltcl_default_factory.

CLASS ltcl_default_factory DEFINITION FINAL FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    METHODS uses_extension_factory FOR TESTING.
ENDCLASS.

CLASS ltcl_default_factory IMPLEMENTATION.
  METHOD uses_extension_factory.
    DATA(resolver) = NEW zasis_cl_customlogic_resolver( ).
    cl_abap_unit_assert=>assert_true( xsdbool( resolver->factory IS INSTANCE OF zasis_cl_extension_factory ) ).
  ENDMETHOD.
ENDCLASS.
