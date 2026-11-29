@path: 'auth'
service AuthService {

    type UserInfo {
        ID          : UUID;
        username    : String(80);
        firstName   : String(80);
        lastName    : String(80);
        fullName    : String(161);
        role        : String(20);
    }

    type LoginResult {
        token   : String(255);
        user    : UserInfo;
    }

    type CurrentUserResult {
        user : UserInfo;
    }

    action login(
        username : String(80),
        password : String(255)
    ) returns LoginResult;

    action currentUser(
        token : String(255)
    ) returns CurrentUserResult;

    action logout(
        token : String(255)
    ) returns Boolean;
}