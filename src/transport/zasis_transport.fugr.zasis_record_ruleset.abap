FUNCTION zasis_record_ruleset.
*"----------------------------------------------------------------------
*"*"Local Interface:
*"  IMPORTING
*"     VALUE(RULESET_UUID) TYPE  ZASIS_RULESET_UUID
*"     VALUE(TRANSPORT_REQUEST) TYPE  TRKORR
*"  EXPORTING
*"     VALUE(MESSAGES) TYPE  ZASIS_TT_TRANSPORT_MSG
*"----------------------------------------------------------------------
  " Remote-enabled only to give CTS its own LUW, see zasis_cl_ruleset_transport.
  " The recorder checks the authorization for the RuleSet.
  messages = NEW zasis_cl_transport_recorder( )->record(
    ruleset_uuid      = ruleset_uuid
    transport_request = transport_request ).

ENDFUNCTION.
