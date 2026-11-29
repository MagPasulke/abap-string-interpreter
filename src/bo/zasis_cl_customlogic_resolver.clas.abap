CLASS zasis_cl_customlogic_resolver DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    INTERFACES zasis_if_customlogic_resolver.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.



CLASS zasis_cl_customlogic_resolver IMPLEMENTATION.

  METHOD zasis_if_customlogic_resolver~resolve.

    DATA instance TYPE REF TO object.

    " Check catalog: class must be registered and active
    " Note: SELECT from DB table (not CDS view) -- required for transpiler
    " compatibility. Simple single-field lookup, no DCL needed here.
    " Written as ORDER BY PRIMARY KEY ... UP TO 1 ROWS: select_single_full_key false positive (see #204).
    " Can return to SELECT SINGLE once the upstream rule fix lands.
    SELECT status FROM zasis_custlogcat
      WHERE class_name = @class_name
      ORDER BY PRIMARY KEY
      INTO TABLE @DATA(statuses)
      UP TO 1 ROWS.

    IF sy-subrc <> 0.
      RAISE EXCEPTION NEW zasis_cx_exc(
        textid    = zasis_cx_exc=>class_not_exist
        classname = class_name ).
    ENDIF.

    DATA(status) = statuses[ 1 ]-status.
    IF status <> zasis_constants=>enhcat_status-active.
      RAISE EXCEPTION NEW zasis_cx_exc(
        textid    = zasis_cx_exc=>error_custom_log_processing
        classname = class_name ).
    ENDIF.

    CREATE OBJECT instance TYPE (class_name).
    result = CAST zasis_if_customlogic( instance ).

  ENDMETHOD.

ENDCLASS.
