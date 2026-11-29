service AuthService {

    action login(
        username : String,
        password : String
    ) returns String;

    action createUser(
        token : String,
        username : String,
        password : String,
        firstName : String,
        lastName : String,
        role : String
    ) returns String;

    action currentUser(
        token : String
    ) returns String;

    action logout(
        token : String
    ) returns String;
}