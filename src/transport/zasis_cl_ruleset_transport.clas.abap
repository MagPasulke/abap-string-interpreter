"! Runs the transport recording in a separate session.
"! CTS commits or rolls back the database itself, e.g. when it creates a task for the user. This is
"! forbidden in the RAP transaction of the caller, so the recorder is called via RFC in its own LUW.
CLASS zasis_cl_ruleset_transport DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    INTERFACES zasis_if_ruleset_transport.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.



CLASS zasis_cl_ruleset_transport IMPLEMENTATION.

  METHOD zasis_if_ruleset_transport~add_to_request.

    DATA rfc_error TYPE c LENGTH 200.

    CALL FUNCTION 'ZASIS_RECORD_RULESET'
      DESTINATION 'NONE'
      EXPORTING
        ruleset_uuid          = ruleset_uuid
        transport_request     = transport_request
      IMPORTING
        messages              = messages
      EXCEPTIONS
        system_failure        = 1 MESSAGE rfc_error
        communication_failure = 2 MESSAGE rfc_error
        OTHERS                = 3.

    IF sy-subrc <> 0.
      messages = VALUE #( ( type       = 'E'
                            id         = 'ZASIS_MSGS'
                            number     = '041'
                            message_v1 = rfc_error(50)
                            message_v2 = rfc_error+50(50)
                            message_v3 = rfc_error+100(50)
                            message_v4 = rfc_error+150(50) ) ).
    ENDIF.

  ENDMETHOD.

ENDCLASS.
