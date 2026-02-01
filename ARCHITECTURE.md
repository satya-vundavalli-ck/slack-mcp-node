# Slack MCP API Architecture Flowchart

```mermaid
flowchart TB
    Start([Application Start]) --> InitEnv[Load Environment Variables<br/>SLACK_BOT_TOKEN<br/>SLACK_USER_TOKEN]
    
    InitEnv --> InitSlackAPI[Initialize SlackAPI Class]
    
    InitSlackAPI --> CheckBotToken{Bot Token<br/>Exists?}
    CheckBotToken -->|No| Error1[Throw Error:<br/>Token Required]
    CheckBotToken -->|Yes| CreateBotClient[Create Slack WebClient<br/>with Bot Token]
    
    CreateBotClient --> CheckUserToken{User Token<br/>Exists?}
    CheckUserToken -->|Yes| CreateUserClient[Create User WebClient<br/>for Enhanced Search]
    CheckUserToken -->|No| BotOnly[Bot Token Only Mode]
    
    CreateUserClient --> CreateMCPServer[Create MCP Server<br/>name: slack-mcp-node<br/>version: 3.2.0]
    BotOnly --> CreateMCPServer
    
    CreateMCPServer --> RegisterHandlers[Register Request Handlers]
    
    RegisterHandlers --> Handler1[ListToolsRequestSchema Handler<br/>Returns 20+ Available Tools]
    RegisterHandlers --> Handler2[CallToolRequestSchema Handler<br/>Executes Tool Requests]
    
    Handler1 --> StartServer[Start Server on StdioServerTransport]
    Handler2 --> StartServer
    
    StartServer --> Listen[Listen for Requests]
    
    Listen --> RequestType{Request Type?}
    
    RequestType -->|List Tools| ReturnTools[Return Tool Schemas:<br/>- Channel Messages<br/>- Send Messages<br/>- Search Messages<br/>- User Info<br/>etc.]
    
    RequestType -->|Call Tool| ParseRequest[Parse Tool Name<br/>and Arguments]
    
    ParseRequest --> ValidateAPI{SlackAPI<br/>Initialized?}
    ValidateAPI -->|No| ReturnError1[Return Error:<br/>API Not Initialized]
    ValidateAPI -->|Yes| SwitchTool{Which Tool?}
    
    SwitchTool -->|Get Messages| GetMessages[Call slackApi.getChannelMessages]
    SwitchTool -->|Send Message| SendMsg[Call slackApi.sendMessage]
    SwitchTool -->|Search| SearchMsg[Call slackApi.searchMessages]
    SwitchTool -->|Other Tools| OtherTools[Call Respective Method]
    
    GetMessages --> ResolveChannel[Resolve Channel Name to ID]
    SendMsg --> ResolveChannel
    SearchMsg --> CheckSearchToken{User Token<br/>Available?}
    
    CheckSearchToken -->|No| SearchError[Return Error:<br/>User Token Required]
    CheckSearchToken -->|Yes| EnhancedSearch[Enhanced Search<br/>with User Token]
    
    ResolveChannel --> IsChannelID{Is Already<br/>Channel ID?}
    IsChannelID -->|Yes C/G/D| UseDirectly[Use ID Directly]
    IsChannelID -->|No| ListChannels[List All Channels]
    
    ListChannels --> MatchChannel{Find Match?}
    MatchChannel -->|Exact Match| UseDirectly
    MatchChannel -->|Case Insensitive| UseDirectly
    MatchChannel -->|Partial Match| UseDirectly
    MatchChannel -->|No Match| TryJoin[Try to Join Channel]
    
    TryJoin --> JoinSuccess{Join<br/>Successful?}
    JoinSuccess -->|Yes| UseDirectly
    JoinSuccess -->|No| ChannelError[Return Error:<br/>Channel Not Found]
    
    UseDirectly --> CallSlackAPI[Call Slack Web API]
    EnhancedSearch --> CallSlackAPI
    OtherTools --> CallSlackAPI
    
    CallSlackAPI --> APISuccess{API Call<br/>Successful?}
    
    APISuccess -->|Yes| ProcessResponse[Process Response<br/>Format Data<br/>Add Metadata]
    APISuccess -->|No| ReturnAPIError[Return API Error]
    
    ProcessResponse --> ReturnSuccess[Return JSON Response<br/>with Result Data]
    
    ReturnSuccess --> Listen
    ReturnError1 --> Listen
    ReturnAPIError --> Listen
    SearchError --> Listen
    ChannelError --> Listen
    ReturnTools --> Listen
    
    Error1 --> End([Server Exit])
    
    style Start fill:#90EE90
    style End fill:#FFB6C1
    style CreateMCPServer fill:#87CEEB
    style CallSlackAPI fill:#FFD700
    style ReturnSuccess fill:#90EE90
    style Error1 fill:#FFB6C1
    style ReturnAPIError fill:#FFB6C1
    style SearchError fill:#FFB6C1
    style ChannelError fill:#FFB6C1
```

## Component Breakdown

### 1. **Initialization Phase**
- Loads environment variables (`SLACK_BOT_TOKEN`, optional `SLACK_USER_TOKEN`)
- Creates SlackAPI instance with Slack WebClient(s)
- Sets up MCP Server with tool capabilities
- Registers request handlers

### 2. **Request Handling Phase**
Two main request types:

#### A. **ListTools Request**
- Returns catalog of 20+ available tools
- Each tool has name, description, and input schema
- Tools include: channel operations, messaging, search, user management

#### B. **CallTool Request**
- Parses tool name and arguments
- Routes to appropriate SlackAPI method
- Handles channel name resolution
- Makes Slack API calls
- Returns formatted responses

### 3. **Key Features**

#### **Channel Resolution**
```
Channel Input → Is it ID (C/G/D prefix)? 
              → Yes: Use directly
              → No: List channels → Try exact match
                                 → Try case-insensitive
                                 → Try partial match
                                 → Try to join channel
                                 → Error if not found
```

#### **Dual Token Support**
- **Bot Token**: Required for basic operations
- **User Token**: Optional, enables enhanced search features

#### **Error Handling**
- Validates API initialization
- Catches Slack API errors
- Returns structured error responses
- Logs all operations

## Tool Categories

1. **Read Operations** (Get data)
   - Get channel messages
   - Get thread messages
   - List channels
   - Get user info
   - Search messages

2. **Write Operations** (Modify data)
   - Send message
   - Update message
   - Delete message
   - Send direct message
   - Reply to thread

3. **Utility Operations**
   - Parse Slack URL
   - Diagnose channel access
   - Get workspace info
   - Get user presence

## Data Flow Example: Get Channel Messages

```
1. Client calls: slack_get_channel_messages(channel="general", limit=10)
2. MCP Server receives CallTool request
3. Routes to slackApi.getChannelMessages()
4. Resolves "general" → Channel ID "C12345"
5. Calls Slack API: conversations.history()
6. Receives messages from Slack
7. Formats response with metadata
8. Returns JSON to client
```
