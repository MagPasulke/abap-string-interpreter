INTERFACE zasis_if_config
  PUBLIC.

  "! Returns the maximum number of items per bulk request.
  "! Falls back to zasis_constants=>bulk-max_items if no valid positive integer is configured.
  METHODS get_bulk_max_items
    RETURNING
      VALUE(max_items) TYPE i.

  "! Returns the maximum request body size in characters.
  "! Falls back to zasis_constants=>input_limit-body_length if no valid positive integer is configured.
  METHODS get_body_max_length
    RETURNING
      VALUE(max_length) TYPE i.

  "! Returns the maximum length of the string to be interpreted in characters.
  "! Falls back to zasis_constants=>input_limit-string_length if no valid positive integer is configured.
  METHODS get_string_max_length
    RETURNING
      VALUE(max_length) TYPE i.

  "! Returns the maximum number of context entries per interpretation.
  "! Falls back to zasis_constants=>input_limit-context_entries if no valid positive integer is configured.
  METHODS get_context_max_entries
    RETURNING
      VALUE(max_entries) TYPE i.

ENDINTERFACE.
