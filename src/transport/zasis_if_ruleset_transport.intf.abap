"! Adds a RuleSet to a transport request. The behavior pool only knows this interface;
"! everything behind it depends on the on-premise transport system (CTS).
INTERFACE zasis_if_ruleset_transport
  PUBLIC.

  "! Records the saved header and all saved items of a RuleSet in an existing transport request.
  "! Either all entries are recorded or none.
  "! @parameter ruleset_uuid      | UUID of the saved RuleSet
  "! @parameter transport_request | Existing, modifiable transport request (or one of its tasks)
  "! @parameter messages          | Result; contains at least one message of type E if nothing was recorded
  METHODS add_to_request
    IMPORTING ruleset_uuid      TYPE zasis_ruleset_uuid
              transport_request TYPE trkorr
    RETURNING VALUE(messages)   TYPE zasis_tt_transport_msg.

ENDINTERFACE.
