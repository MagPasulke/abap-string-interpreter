CLASS zasis_cl_extension_factory DEFINITION
  PUBLIC FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    INTERFACES zasis_if_extension_factory.
ENDCLASS.



CLASS zasis_cl_extension_factory IMPLEMENTATION.

  METHOD zasis_if_extension_factory~create_customlogic.
    DATA instance TYPE REF TO object.

    CREATE OBJECT instance TYPE (class_name).
    result = CAST zasis_if_customlogic( instance ).
  ENDMETHOD.

  METHOD zasis_if_extension_factory~create_event_producer.
    DATA instance TYPE REF TO object.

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
