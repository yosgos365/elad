export const FIRESTORE_RULES_TEXT = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }

    function isValidId(id) {
      return id is string && id.size() >= 1 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$');
    }

    function isValidStudentId(id) {
      return id is string && id.size() >= 1 && id.size() <= 10 && id.matches('^[0-9]+$');
    }

    function isValidDateStr(d) {
      return d is string && d.size() == 10 && d.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    function isSignedIn() {
      return request.auth != null;
    }

    function isAdmin() {
      return isSignedIn() && (
        (request.auth.token.email == 'yossigoshen770@gmail.com' && request.auth.token.email_verified == true)
        || request.auth.uid == 'TkpEq49JEIYUsctw7sgcyCIkH5N2'
        || exists(/databases/$(database)/documents/admins/$(request.auth.uid))
      );
    }

    function isRegisteredShaliach() {
      return isSignedIn() && exists(/databases/$(database)/documents/shluchim/$(request.auth.uid));
    }

    function isActiveShaliach() {
      return isRegisteredShaliach() || isAdmin();
    }

    function isValidShaliach(data) {
      return data.keys().hasAll(['uid', 'username', 'displayName', 'isPublicViewable', 'createdAt'])
        && data.keys().hasOnly(['uid', 'username', 'displayName', 'isPublicViewable', 'createdAt'])
        && isValidId(data.uid)
        && data.username is string && data.username.size() >= 1 && data.username.size() <= 50
        && data.displayName is string && data.displayName.size() >= 1 && data.displayName.size() <= 80
        && data.isPublicViewable == true
        && data.createdAt is timestamp;
    }

    function isValidCall(data) {
      return data.keys().hasAll(['studentId', 'studentName', 'shaliachUid', 'shaliachName', 'callDate', 'summary', 'isPublicViewable', 'createdAt', 'updatedAt'])
        && data.keys().hasOnly(['studentId', 'studentName', 'shaliachUid', 'shaliachName', 'callDate', 'summary', 'isPublicViewable', 'createdAt', 'updatedAt'])
        && isValidStudentId(data.studentId)
        && data.studentName is string && data.studentName.size() >= 1 && data.studentName.size() <= 120
        && isValidId(data.shaliachUid)
        && data.shaliachName is string && data.shaliachName.size() >= 1 && data.shaliachName.size() <= 80
        && isValidDateStr(data.callDate)
        && data.summary is string && data.summary.size() >= 1 && data.summary.size() <= 2000
        && data.isPublicViewable is bool
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidNote(data) {
      return data.keys().hasAll(['studentId', 'studentName', 'content', 'pinned', 'authorUid', 'authorName', 'isPublicViewable', 'createdAt', 'updatedAt'])
        && data.keys().hasOnly(['studentId', 'studentName', 'content', 'pinned', 'authorUid', 'authorName', 'isPublicViewable', 'createdAt', 'updatedAt'])
        && isValidStudentId(data.studentId)
        && data.studentName is string && data.studentName.size() >= 1 && data.studentName.size() <= 120
        && data.content is string && data.content.size() >= 1 && data.content.size() <= 2000
        && data.pinned is bool
        && isValidId(data.authorUid)
        && data.authorName is string && data.authorName.size() >= 1 && data.authorName.size() <= 80
        && data.isPublicViewable is bool
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidReminder(data) {
      return data.keys().hasAll(['studentId', 'studentName', 'title', 'dueDate', 'status', 'assignedUid', 'assignedName', 'createdByUid', 'createdByName', 'isPublicViewable', 'createdAt', 'updatedAt'])
        && data.keys().hasOnly(['studentId', 'studentName', 'title', 'dueDate', 'status', 'assignedUid', 'assignedName', 'createdByUid', 'createdByName', 'isPublicViewable', 'createdAt', 'updatedAt'])
        && isValidStudentId(data.studentId)
        && data.studentName is string && data.studentName.size() >= 1 && data.studentName.size() <= 120
        && data.title is string && data.title.size() >= 1 && data.title.size() <= 300
        && isValidDateStr(data.dueDate)
        && data.status in ['open', 'done']
        && isValidId(data.assignedUid)
        && data.assignedName is string && data.assignedName.size() >= 1 && data.assignedName.size() <= 80
        && isValidId(data.createdByUid)
        && data.createdByName is string && data.createdByName.size() >= 1 && data.createdByName.size() <= 80
        && data.isPublicViewable is bool
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidBackup(data) {
      return data.keys().hasAll(['reason', 'label', 'backupDate', 'createdByUid', 'createdByName', 'remindersCount', 'callsCount', 'notesCount', 'payloadJson', 'createdAtMs', 'createdAt'])
        && data.keys().hasOnly(['reason', 'label', 'backupDate', 'createdByUid', 'createdByName', 'remindersCount', 'callsCount', 'notesCount', 'payloadJson', 'createdAtMs', 'createdAt'])
        && data.reason in ['daily_0001', 'auto_change', 'manual', 'pre_restore']
        && data.label is string && data.label.size() >= 1 && data.label.size() <= 150
        && isValidDateStr(data.backupDate)
        && isValidId(data.createdByUid)
        && data.createdByName is string && data.createdByName.size() >= 1 && data.createdByName.size() <= 80
        && data.remindersCount is int && data.remindersCount >= 0 && data.remindersCount <= 10000
        && data.callsCount is int && data.callsCount >= 0 && data.callsCount <= 10000
        && data.notesCount is int && data.notesCount >= 0 && data.notesCount <= 10000
        && data.payloadJson is string && data.payloadJson.size() >= 2 && data.payloadJson.size() <= 900000
        && data.createdAtMs is int && data.createdAtMs > 0
        && data.createdAt is timestamp;
    }

    match /admins/{uid} {
      allow get: if isSignedIn() && isValidId(uid) && uid == request.auth.uid;
      allow list, write: if false;
    }

    match /shluchim/{uid} {
      allow get: if isSignedIn() && isValidId(uid) && (resource.data.isPublicViewable == true || uid == request.auth.uid);
      allow list: if isSignedIn() && resource.data.isPublicViewable == true;
      allow create: if isSignedIn()
        && isValidId(uid)
        && uid == request.auth.uid
        && isValidShaliach(incoming())
        && incoming().uid == request.auth.uid
        && incoming().createdAt == request.time;
      allow update: if isSignedIn()
        && isValidId(uid)
        && isValidShaliach(incoming())
        && (uid == request.auth.uid || isAdmin())
        && incoming().uid == existing().uid
        && incoming().username == existing().username
        && incoming().createdAt == existing().createdAt
        && incoming().diff(existing()).affectedKeys().hasOnly(['displayName']);
      allow delete: if isAdmin() && isValidId(uid);
    }

    match /calls/{callId} {
      allow get: if isSignedIn() && isValidId(callId) && (resource.data.isPublicViewable == true || resource.data.shaliachUid == request.auth.uid);
      allow list: if isSignedIn() && (resource.data.isPublicViewable == true || resource.data.shaliachUid == request.auth.uid);
      allow create: if isActiveShaliach()
        && isValidId(callId)
        && isValidCall(incoming())
        && (incoming().shaliachUid == request.auth.uid || isAdmin())
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time;
      allow update: if isActiveShaliach()
        && isValidId(callId)
        && isValidCall(incoming())
        && (existing().shaliachUid == request.auth.uid || (existing().isPublicViewable == true && isAdmin()))
        && incoming().updatedAt == request.time
        && incoming().shaliachUid == existing().shaliachUid
        && incoming().shaliachName == existing().shaliachName
        && incoming().studentId == existing().studentId
        && incoming().studentName == existing().studentName
        && incoming().createdAt == existing().createdAt
        && incoming().diff(existing()).affectedKeys().hasOnly(['callDate', 'summary', 'isPublicViewable', 'updatedAt']);
      allow delete: if isActiveShaliach()
        && isValidId(callId)
        && (existing().shaliachUid == request.auth.uid || (existing().isPublicViewable == true && isAdmin()));
    }

    match /notes/{noteId} {
      allow get: if isSignedIn() && isValidId(noteId) && (resource.data.isPublicViewable == true || resource.data.authorUid == request.auth.uid);
      allow list: if isSignedIn() && (resource.data.isPublicViewable == true || resource.data.authorUid == request.auth.uid);
      allow create: if isActiveShaliach()
        && isValidId(noteId)
        && isValidNote(incoming())
        && (incoming().authorUid == request.auth.uid || isAdmin())
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time;
      allow update: if isActiveShaliach()
        && isValidId(noteId)
        && isValidNote(incoming())
        && incoming().updatedAt == request.time
        && incoming().authorUid == existing().authorUid
        && incoming().authorName == existing().authorName
        && incoming().studentId == existing().studentId
        && incoming().studentName == existing().studentName
        && incoming().createdAt == existing().createdAt
        && (
          (
            existing().authorUid == request.auth.uid
            && incoming().diff(existing()).affectedKeys().hasOnly(['content', 'pinned', 'isPublicViewable', 'updatedAt'])
          )
          || (
            existing().isPublicViewable == true
            && isAdmin()
            && incoming().diff(existing()).affectedKeys().hasOnly(['content', 'pinned', 'isPublicViewable', 'updatedAt'])
          )
          || (
            existing().isPublicViewable == true
            && incoming().diff(existing()).affectedKeys().hasOnly(['content', 'pinned', 'updatedAt'])
          )
        );
      allow delete: if isActiveShaliach()
        && isValidId(noteId)
        && (existing().authorUid == request.auth.uid || (existing().isPublicViewable == true && isAdmin()));
    }

    match /reminders/{reminderId} {
      allow get: if isSignedIn() && isValidId(reminderId) && (resource.data.isPublicViewable == true || resource.data.createdByUid == request.auth.uid);
      allow list: if isSignedIn() && (resource.data.isPublicViewable == true || resource.data.createdByUid == request.auth.uid);
      allow create: if isActiveShaliach()
        && isValidId(reminderId)
        && isValidReminder(incoming())
        && (incoming().createdByUid == request.auth.uid || isAdmin())
        && (incoming().status == 'open' || isAdmin())
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time;
      allow update: if isActiveShaliach()
        && isValidId(reminderId)
        && isValidReminder(incoming())
        && incoming().updatedAt == request.time
        && incoming().createdByUid == existing().createdByUid
        && incoming().createdByName == existing().createdByName
        && incoming().studentId == existing().studentId
        && incoming().studentName == existing().studentName
        && incoming().createdAt == existing().createdAt
        && (
          (
            existing().createdByUid == request.auth.uid
            && incoming().diff(existing()).affectedKeys().hasOnly(['status', 'title', 'dueDate', 'assignedUid', 'assignedName', 'isPublicViewable', 'updatedAt'])
          )
          || (
            existing().isPublicViewable == true
            && isAdmin()
            && incoming().diff(existing()).affectedKeys().hasOnly(['status', 'title', 'dueDate', 'assignedUid', 'assignedName', 'isPublicViewable', 'updatedAt'])
          )
          || (
            existing().isPublicViewable == true
            && (
              incoming().diff(existing()).affectedKeys().hasOnly(['status', 'updatedAt'])
              || (
                existing().status == 'open'
                && existing().assignedUid == request.auth.uid
                && incoming().diff(existing()).affectedKeys().hasOnly(['title', 'dueDate', 'assignedUid', 'assignedName', 'updatedAt'])
              )
            )
          )
        );
      allow delete: if isActiveShaliach()
        && isValidId(reminderId)
        && (existing().createdByUid == request.auth.uid || (existing().isPublicViewable == true && (existing().assignedUid == request.auth.uid || isAdmin())));
    }

    match /backups/{backupId} {
      allow get, delete: if isAdmin() && isValidId(backupId);
      allow list: if isAdmin();
      allow create: if isActiveShaliach()
        && isValidId(backupId)
        && isValidBackup(incoming())
        && incoming().createdAt == request.time;
      allow update: if false;
    }
  }
}
`;
