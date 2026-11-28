Feature: Static build validation

  As the owner of wahidyankf-web
  I want the static build check to fail when a public route is missing or empty
  So that a broken build is caught before it is published

  # Exemption(e2e): The static build check reads the build output directory and has no browser boundary; alternative-proof: test:integration / The static build check names every missing route and every route rendered without its content
  @e2e-exempt
  # Behaviour: GH-022
  Scenario: The static build check names every missing route and every route rendered without its content
    Given a static build is missing the /cv route
    And a static build renders the /personal-projects route without its content
    When the static build check runs
    Then the check fails
    And the failure names both routes
