CLASS zasis_cx_exc DEFINITION
  PUBLIC
  INHERITING FROM cx_static_check
  CREATE PUBLIC .

  PUBLIC SECTION.
    INTERFACES if_t100_dyn_msg.
    INTERFACES if_t100_message.

    CONSTANTS: BEGIN OF invalid_api_route,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '005',
                 attr1 TYPE scx_attrname VALUE 'ROUTE',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF invalid_api_route.

    CONSTANTS: BEGIN OF content_not_json,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '006',
                 attr1 TYPE scx_attrname VALUE '',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF content_not_json.

    CONSTANTS: BEGIN OF unknown_ruleset,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '007',
                 attr1 TYPE scx_attrname VALUE 'RULESET',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF unknown_ruleset.

    CONSTANTS: BEGIN OF ambiguous_ruleset,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '025',
                 attr1 TYPE scx_attrname VALUE 'RULESET',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF ambiguous_ruleset.

    CONSTANTS: BEGIN OF invalid_interpretation_type,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '008',
                 attr1 TYPE scx_attrname VALUE '',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF invalid_interpretation_type.

    CONSTANTS: BEGIN OF error_custom_log_processing,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '009',
                 attr1 TYPE scx_attrname VALUE '',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF error_custom_log_processing.

    CONSTANTS: BEGIN OF class_no_intf,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '014',
                 attr1 TYPE scx_attrname VALUE 'CLASSNAME',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF class_no_intf.

    CONSTANTS: BEGIN OF class_not_exist,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '004',
                 attr1 TYPE scx_attrname VALUE 'CLASSNAME',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF class_not_exist.

    CONSTANTS: BEGIN OF string_to_interpret_empty,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '015',
                 attr1 TYPE scx_attrname VALUE '',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF string_to_interpret_empty.

    CONSTANTS: BEGIN OF method_not_supported,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '016',
                 attr1 TYPE scx_attrname VALUE 'METHOD',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF method_not_supported.

    CONSTANTS: BEGIN OF http_request_read_error,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '017',
                 attr1 TYPE scx_attrname VALUE 'ROUTE',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF http_request_read_error.

    CONSTANTS: BEGIN OF bulk_items_empty,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '020',
                 attr1 TYPE scx_attrname VALUE '',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF bulk_items_empty.

    CONSTANTS: BEGIN OF bulk_too_many_items,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '021',
                 attr1 TYPE scx_attrname VALUE 'MAX_ITEMS',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF bulk_too_many_items.

    CONSTANTS: BEGIN OF bulk_item_id_missing,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '022',
                 attr1 TYPE scx_attrname VALUE 'ITEM_POSITION',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF bulk_item_id_missing.

    CONSTANTS: BEGIN OF bulk_item_id_duplicate,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '023',
                 attr1 TYPE scx_attrname VALUE 'ITEM_ID',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF bulk_item_id_duplicate.

    CONSTANTS: BEGIN OF ruleset_id_too_long,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '026',
                 attr1 TYPE scx_attrname VALUE 'LIMIT',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF ruleset_id_too_long.

    CONSTANTS: BEGIN OF body_too_large,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '027',
                 attr1 TYPE scx_attrname VALUE 'LIMIT',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF body_too_large.

    CONSTANTS: BEGIN OF string_too_long,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '028',
                 attr1 TYPE scx_attrname VALUE 'LIMIT',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF string_too_long.

    CONSTANTS: BEGIN OF context_too_many_entries,
                 msgid TYPE symsgid      VALUE 'ZASIS_MSGS',
                 msgno TYPE symsgno      VALUE '029',
                 attr1 TYPE scx_attrname VALUE 'LIMIT',
                 attr2 TYPE scx_attrname VALUE '',
                 attr3 TYPE scx_attrname VALUE '',
                 attr4 TYPE scx_attrname VALUE '',
               END OF context_too_many_entries.

    "! Creates a general ZASIS exception with a T100 message and optional message variable attributes.
    "! @parameter textid      | T100 message key identifying the error text; uses the default text if omitted
    "! @parameter previous    | Previous exception that caused this one, for exception chaining
    "! @parameter route       | API route used as message variable &1 (e.g. for invalid_api_route message)
    "! @parameter ruleset     | RuleSet ID used as message variable &1 (e.g. for unknown_ruleset message)
    "! @parameter classname   | Class name used as message variable &1 (e.g. for class_not_exist or class_no_intf message)
    "! @parameter method      | HTTP method used as message variable &1 (e.g. for method_not_supported message)
    "! @parameter max_items     | Maximum number of bulk items used as message variable &1 (bulk_too_many_items)
    "! @parameter item_position | 1-based bulk item position used as message variable &1 (bulk_item_id_missing)
    "! @parameter item_id       | Bulk item id used as message variable &1 (bulk_item_id_duplicate)
    "! @parameter limit         | Exceeded input limit used as message variable &1 (e.g. for string_too_long message)
    "! @parameter http_status | HTTP status code for error responses (default '400')
    METHODS constructor
      IMPORTING textid        LIKE if_t100_message=>t100key OPTIONAL
                previous      LIKE previous                 OPTIONAL
                route         TYPE string                   OPTIONAL
                ruleset       TYPE zasis_ruleset_id         OPTIONAL
                classname     TYPE zasis_customlogic        OPTIONAL
                method        TYPE string                   OPTIONAL
                max_items     TYPE i                        OPTIONAL
                item_position TYPE i                        OPTIONAL
                item_id       TYPE string                   OPTIONAL
                limit         TYPE i                        OPTIONAL
                http_status   TYPE string                   DEFAULT '400'.

    DATA route         TYPE string            READ-ONLY.
    DATA ruleset       TYPE zasis_ruleset_id  READ-ONLY.
    DATA classname     TYPE zasis_customlogic READ-ONLY.
    DATA method        TYPE string            READ-ONLY.
    DATA max_items     TYPE i                 READ-ONLY.
    DATA item_position TYPE i                 READ-ONLY.
    DATA item_id       TYPE string            READ-ONLY.
    DATA limit         TYPE i                 READ-ONLY.
    DATA http_status   TYPE string            READ-ONLY.

  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.



CLASS zasis_cx_exc IMPLEMENTATION.


  METHOD constructor ##ADT_SUPPRESS_GENERATION.
    CALL METHOD super->constructor
      EXPORTING
        previous = previous.
    CLEAR me->textid.
    IF textid IS INITIAL.
      if_t100_message~t100key = if_t100_message=>default_textid.
    ELSE.
      if_t100_message~t100key = textid.
    ENDIF.

    me->route = route.
    me->ruleset = ruleset.
    me->classname = classname.
    me->method = method.
    me->max_items = max_items.
    me->item_position = item_position.
    me->item_id = item_id.
    me->limit = limit.
    me->http_status = http_status.

  ENDMETHOD.
ENDCLASS.
