CLASS zasis_cl_auth_checker DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC .

  PUBLIC SECTION.

    INTERFACES zasis_if_auth_checker .

    "! Checks whether the current user may perform an activity on any RuleSet. For RAP global authorization,
    "! where no RuleSet ID is known yet.
    "! @parameter activity | Activity code of ZASIS_GRL (01 create, 02 change, 06 delete)
    "! @parameter result   | True if the user is authorized for the activity
    CLASS-METHODS is_activity_allowed
      IMPORTING activity      TYPE activ_auth
      RETURNING VALUE(result) TYPE abap_bool.
  PROTECTED SECTION.
  PRIVATE SECTION.
    METHODS check_activity
      IMPORTING ruleset_id TYPE zasis_ruleset_id
                activity   TYPE activ_auth
      RAISING   zasis_cx_no_auth.
ENDCLASS.



CLASS zasis_cl_auth_checker IMPLEMENTATION.

  METHOD is_activity_allowed.
    AUTHORITY-CHECK OBJECT 'ZASIS_GRL'
                    ID 'ZASIS_RULE' DUMMY
                    ID 'ACTVT' FIELD activity.
    result = xsdbool( sy-subrc = 0 ).
  ENDMETHOD.

  METHOD zasis_if_auth_checker~check_execute.
    check_activity( ruleset_id = ruleset_id
                    activity   = '16' ).
  ENDMETHOD.

  METHOD zasis_if_auth_checker~check_read.
    check_activity( ruleset_id = ruleset_id
                    activity   = '03' ).
  ENDMETHOD.

  METHOD zasis_if_auth_checker~check_change.
    check_activity( ruleset_id = ruleset_id
                    activity   = '02' ).
  ENDMETHOD.

  METHOD zasis_if_auth_checker~check_create.
    check_activity( ruleset_id = ruleset_id
                    activity   = '01' ).
  ENDMETHOD.

  METHOD check_activity.
    ASSERT ruleset_id IS NOT INITIAL.

    AUTHORITY-CHECK OBJECT 'ZASIS_GRL'
                    ID 'ZASIS_RULE' FIELD ruleset_id
                    ID 'ACTVT' FIELD activity.
    IF sy-subrc <> 0.
      RAISE EXCEPTION NEW zasis_cx_no_auth( ).
    ENDIF.
  ENDMETHOD.

ENDCLASS.
