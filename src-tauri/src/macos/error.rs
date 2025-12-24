use thiserror::Error;

#[derive(Debug, Error)]
pub enum WindowError {
    #[error("Window index {0} out of bounds (total windows: {1})")]
    WindowIndexOutOfBounds(usize, usize),

    #[error("Failed to set window position: AX error code {0}")]
    FailedToSetPosition(i32),

    #[error("Failed to set window size: AX error code {0}")]
    FailedToSetSize(i32),
}

impl From<WindowError> for String {
    fn from(error: WindowError) -> Self {
        error.to_string()
    }
}
