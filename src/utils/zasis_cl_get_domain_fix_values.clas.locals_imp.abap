CLASS lcl_domain_selection IMPLEMENTATION.
  METHOD apply.
    SELECT domain_name, pos, low, high, description FROM @result AS data_source_fields
       WHERE domain_name IN @domain_range
       ORDER BY domain_name
       INTO TABLE @result
       UP TO @max_index ROWS ##SUBRC_OK.
  ENDMETHOD.
ENDCLASS.
