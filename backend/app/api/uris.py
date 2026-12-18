class AuthURIs:
    REGISTER = "/register"
    LOGIN = "/login"
    REFRESH = "/refresh"
    ME = "/me"


class IncidentURIs:
    ANALYZE = "/analyze"


class ChatURIs:
    ROOT = "/"
    SESSION = "/{session_id}"
    MESSAGES = "/{session_id}/messages"
    EXECUTIONS = "/{session_id}/executions"


class StreamURIs:
    INCIDENT = "/incident"


class DocumentURIs:
    CONVERT = "/convert"


__all__ = ["AuthURIs", "IncidentURIs", "ChatURIs", "StreamURIs", "DocumentURIs"]
