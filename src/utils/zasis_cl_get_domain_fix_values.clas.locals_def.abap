CLASS lcl_domain_selection DEFINITION.
  PUBLIC SECTION.
    " Same layout as ZASIS_I_DOMAIN_FIX_VALUES; open-abap cannot instantiate custom entities.
    TYPES: BEGIN OF ty_row,
             domain_name TYPE c LENGTH 30,
             pos         TYPE n LENGTH 4,
             low         TYPE c LENGTH 10,
             high        TYPE c LENGTH 10,
             description TYPE c LENGTH 60,
           END OF ty_row,
           ty_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.

    METHODS apply IMPORTING domain_range TYPE if_rap_query_filter=>tt_range_option
                            max_index    TYPE i
                  CHANGING  result       TYPE ty_rows.
ENDCLASS.
