*"* use this source file for your ABAP unit test classes

CLASS ltcl_message_consistency DEFINITION FOR TESTING
  DURATION SHORT
  RISK LEVEL HARMLESS FINAL.

  PRIVATE SECTION.
    METHODS assert_message_resolves
      IMPORTING textid LIKE if_t100_message=>t100key.

    METHODS test_duplicate_rulesetid FOR TESTING.
    METHODS test_invalid_regex FOR TESTING.
    METHODS test_no_auth FOR TESTING.
    METHODS test_event_producer_not_exist FOR TESTING.
    METHODS test_event_producer_no_intf FOR TESTING.
    METHODS test_custom_logic_not_exist FOR TESTING.
    METHODS test_custom_logic_no_intf FOR TESTING.
    METHODS test_invalid_config_key FOR TESTING.
    METHODS constructor_defaults FOR TESTING.
    METHODS constructor_with_context FOR TESTING.
ENDCLASS.

CLASS ltcl_message_consistency IMPLEMENTATION.

  METHOD assert_message_resolves.
    MESSAGE ID textid-msgid TYPE 'E' NUMBER textid-msgno INTO DATA(msg_text).

    cl_abap_unit_assert=>assert_not_initial(
      act = msg_text
      msg = |Message { textid-msgid }/{ textid-msgno } could not be resolved| ).
  ENDMETHOD.

  METHOD test_duplicate_rulesetid.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>duplicate_rulesetid ).
  ENDMETHOD.

  METHOD test_invalid_regex.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>invalid_regex ).
  ENDMETHOD.

  METHOD test_no_auth.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>no_auth ).

    DATA(exc) = zasis_cx_ruleset_ui=>no_auth_message( `Delete` ).
    cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                        exp = zasis_cx_ruleset_ui=>no_auth ).
    cl_abap_unit_assert=>assert_equals( act = exc->if_abap_behv_message~m_severity
                                        exp = if_abap_behv_message=>severity-error ).
    cl_abap_unit_assert=>assert_equals( act = exc->action
                                        exp = `Delete` ).
  ENDMETHOD.

  METHOD test_event_producer_not_exist.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>event_producer_not_exist ).
  ENDMETHOD.

  METHOD test_event_producer_no_intf.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>event_producer_no_intf ).
  ENDMETHOD.

  METHOD test_custom_logic_not_exist.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>custom_logic_not_exist ).
  ENDMETHOD.

  METHOD test_custom_logic_no_intf.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>custom_logic_no_intf ).
  ENDMETHOD.

  METHOD test_invalid_config_key.
    assert_message_resolves( textid = zasis_cx_ruleset_ui=>invalid_config_key ).
  ENDMETHOD.

  METHOD constructor_defaults.
    DATA(exc) = NEW zasis_cx_ruleset_ui( ).

    cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                        exp = if_t100_message=>default_textid ).
    cl_abap_unit_assert=>assert_equals( act = exc->if_abap_behv_message~m_severity
                                        exp = if_abap_behv_message=>severity-error ).
    cl_abap_unit_assert=>assert_initial( exc->previous ).
  ENDMETHOD.

  METHOD constructor_with_context.
    DATA(cause) = NEW zasis_cx_exc( ).
    DATA(exc) = NEW zasis_cx_ruleset_ui(
      textid    = zasis_cx_ruleset_ui=>invalid_regex
      severity  = if_abap_behv_message=>severity-warning
      previous  = cause
      rulesetid = 'Scan01'
      regex     = '[abc'
      classname = 'ZCL_SCAN'
      action    = `Validate`
      configkey = 'BULK_MAX' ).

    cl_abap_unit_assert=>assert_equals( act = exc->if_t100_message~t100key
                                        exp = zasis_cx_ruleset_ui=>invalid_regex ).
    cl_abap_unit_assert=>assert_equals( act = exc->if_abap_behv_message~m_severity
                                        exp = if_abap_behv_message=>severity-warning ).
    cl_abap_unit_assert=>assert_equals( act = exc->previous
                                        exp = cause ).
    cl_abap_unit_assert=>assert_equals( act = exc->rulesetid
                                        exp = 'Scan01' ).
    cl_abap_unit_assert=>assert_equals( act = exc->regex
                                        exp = '[abc' ).
    cl_abap_unit_assert=>assert_equals( act = exc->classname
                                        exp = 'ZCL_SCAN' ).
    cl_abap_unit_assert=>assert_equals( act = exc->action
                                        exp = `Validate` ).
    cl_abap_unit_assert=>assert_equals( act = exc->configkey
                                        exp = 'BULK_MAX' ).
  ENDMETHOD.

ENDCLASS.
