CLASS zasis_cl_customlogic_resolver DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    INTERFACES zasis_if_customlogic_resolver.
    "! @parameter factory | Instantiates active custom logic classes; defaults to zasis_cl_extension_factory
    METHODS constructor IMPORTING factory TYPE REF TO zasis_if_extension_factory OPTIONAL.

  PROTECTED SECTION.
  PRIVATE SECTION.
    DATA factory TYPE REF TO zasis_if_extension_factory.
ENDCLASS.



CLASS zasis_cl_customlogic_resolver IMPLEMENTATION.

  METHOD constructor.
    me->factory = COND #( WHEN factory IS BOUND THEN factory ELSE NEW zasis_cl_extension_factory( ) ).
  ENDMETHOD.

  METHOD zasis_if_customlogic_resolver~resolve.

    " Check catalog: class must be registered and active
    " Note: SELECT from DB table (not CDS view) -- required for transpiler
    " compatibility. Simple single-field lookup, no DCL needed here.
    SELECT SINGLE status FROM zasis_custlogcat
      WHERE class_name = @class_name
      INTO @DATA(status).

    IF sy-subrc <> 0.
      RAISE EXCEPTION NEW zasis_cx_exc(
        textid    = zasis_cx_exc=>class_not_exist
        classname = class_name ).
    ENDIF.

    IF status <> zasis_constants=>enhcat_status-active.
      RAISE EXCEPTION NEW zasis_cx_exc(
        textid    = zasis_cx_exc=>error_custom_log_processing
        classname = class_name ).
    ENDIF.

    result = factory->create_customlogic( class_name ).

  ENDMETHOD.

ENDCLASS.
