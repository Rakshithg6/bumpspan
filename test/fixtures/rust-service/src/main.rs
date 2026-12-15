use std::mem;

lazy_static! {
    static ref NAME: String = String::from("svc");
}

fn describe(err: &dyn std::error::Error) -> String {
    err.description().to_string()
}

fn main() {
    let value: u32 = unsafe { mem::uninitialized() };
    let text = try!(read_config());
    println!("{} {} {}", NAME, value, text);
}
