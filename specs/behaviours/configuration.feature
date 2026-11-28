Feature: Local port configuration

  As the developer running wahidyankf-web on my machine
  I want the local server to use the port I name for this site
  So that a generic PORT variable set by my shell does not move it

  # Exemption(e2e): Starting the local server has no browser boundary; alternative-proof: test:integration / The local server listens on the port named by WAHIDYANKF_WWW_PORT
  @e2e-exempt
  # Behaviour: GH-020
  Scenario: The local server listens on the port named by WAHIDYANKF_WWW_PORT
    Given WAHIDYANKF_WWW_PORT names one free port and PORT names another
    When the static server starts
    Then the server answers on the port named by WAHIDYANKF_WWW_PORT
    And the port named by PORT stays closed
