INTERFACE zasis_if_extension_factory PUBLIC.

  "! Creates an instance after the resolver has checked the custom logic catalog.
  METHODS create_customlogic
    IMPORTING
      class_name    TYPE zasis_customlogic
    RETURNING
      VALUE(result) TYPE REF TO zasis_if_customlogic
    RAISING
      zasis_cx_exc.

  "! Creates an event producer, returning an initial reference if it cannot be resolved.
  METHODS create_event_producer
    IMPORTING
      class_name    TYPE zasis_event_producer
    RETURNING
      VALUE(result) TYPE REF TO zasis_if_event_producer
    RAISING
      zasis_cx_exc.

ENDINTERFACE.
