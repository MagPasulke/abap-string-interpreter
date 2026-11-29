CLASS zasis_cl_ev_producer_resolver DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC .

  PUBLIC SECTION.
    INTERFACES zasis_if_ev_producer_resolver.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.



CLASS zasis_cl_ev_producer_resolver IMPLEMENTATION.

  METHOD zasis_if_ev_producer_resolver~resolve.

    DATA instance TYPE REF TO object.

    " Check catalog: class must be registered and active
    " Note: SELECT from DB table (not CDS view) required for transpiler
    " compatibility. Simple single-field lookup, no DCL needed here.
    " Written as ORDER BY PRIMARY KEY ... UP TO 1 ROWS: select_single_full_key false positive (see #204).
    " Can return to SELECT SINGLE once the upstream rule fix lands.
    SELECT status FROM zasis_evtprodcat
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

    TRY.
        zasis_cl_class_validator=>check_implements(
          class_name     = CONV string( class_name )
          interface_name = zasis_constants=>ruleset_execution-event_producer_if_name ).

        CREATE OBJECT instance TYPE (class_name).
        result = CAST zasis_if_event_producer( instance ).

      CATCH zasis_cx_exc cx_sy_create_object_error.
        RETURN.
    ENDTRY.

  ENDMETHOD.

ENDCLASS.
